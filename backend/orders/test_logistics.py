from datetime import time, timedelta
from decimal import Decimal
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient

from accounts.models import User
from notifications.models import Notification
from orders.models import (
    Cart,
    CartItem,
    DeliverySlot,
    Order,
    OrderItem,
    OrderItemShipmentEvent,
)
from products.models import Category, Product
from services.delivery_slot_service import DeliverySlotService, IST_TZ
from services.order_service import OrderService


class DeliverySlotsAndShipmentTrackingTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username='admin_log',
            email='admin_log@farmket.test',
            password='Password@123',
            user_type='admin',
            is_staff=True,
        )
        self.farmer1 = User.objects.create_user(
            username='farmer_log1',
            email='farmer_log1@farmket.test',
            password='Password@123',
            user_type='farmer',
            first_name='Ajay',
            last_name='Shinde',
        )
        self.farmer2 = User.objects.create_user(
            username='farmer_log2',
            email='farmer_log2@farmket.test',
            password='Password@123',
            user_type='farmer',
            first_name='Meena',
            last_name='Kulkarni',
        )
        self.buyer = User.objects.create_user(
            username='buyer_log',
            email='buyer_log@farmket.test',
            password='Password@123',
            user_type='buyer',
        )
        self.cat = Category.objects.create(name='Produce', slug='produce-log')
        self.p1 = Product.objects.create(
            farmer=self.farmer1,
            category=self.cat,
            name='Carrots',
            slug='carrots-log',
            description='Fresh',
            price=Decimal('60.00'),
            stock_quantity=50,
            unit='kg',
            is_available=True,
        )
        self.p2 = Product.objects.create(
            farmer=self.farmer2,
            category=self.cat,
            name='Spinach',
            slug='spinach-log',
            description='Fresh',
            price=Decimal('40.00'),
            stock_quantity=50,
            unit='bundle',
            is_available=True,
        )
        self.tomorrow_ist = timezone.now().astimezone(IST_TZ).date() + timedelta(days=1)
        self.slot = DeliverySlot.objects.create(
            slot_date=self.tomorrow_ist,
            window_code='morning',
            label='Morning',
            start_time=time(7, 0),
            end_time=time(10, 0),
            capacity=1,
            cutoff_hours=2,
            is_active=True,
        )
        self.client = APIClient()

    def _add_to_cart(self, product, qty=1):
        cart, _ = Cart.objects.get_or_create(buyer=self.buyer)
        CartItem.objects.create(cart=cart, product=product, quantity=qty)

    def test_optional_slot_and_capacity_one_slot_per_multi_farmer_order(self):
        # 1) Legacy order without delivery slot still works
        self._add_to_cart(self.p1, 2)
        self.client.force_authenticate(user=self.buyer)
        res_no_slot = self.client.post(
            '/api/orders/orders/',
            {'delivery_address': '12 MG Road, Pune, MH', 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(res_no_slot.status_code, 201)
        self.assertIsNone(res_no_slot.data['delivery_slot_summary'])

        # 2) Multi-farmer order reserves EXACTLY 1 slot capacity (not 2)
        self._add_to_cart(self.p1, 1)
        self._add_to_cart(self.p2, 2)
        res_slot = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': '12 MG Road, Pune, MH',
                'payment_method': 'cod',
                'delivery_slot_id': self.slot.id,
            },
            format='json',
        )
        self.assertEqual(res_slot.status_code, 201)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.reserved_count, 1)
        self.assertEqual(res_slot.data['delivery_slot_summary']['window_code'], 'morning')
        self.assertEqual(res_slot.data['delivery_slot_summary']['timezone'], 'Asia/Kolkata')

        # 3) Second order trying to book full slot fails with 400 and keeps cart intact
        self._add_to_cart(self.p1, 1)
        res_full = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': '12 MG Road, Pune, MH',
                'payment_method': 'cod',
                'delivery_slot_id': self.slot.id,
            },
            format='json',
        )
        self.assertEqual(res_full.status_code, 400)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.reserved_count, 1)
        self.assertEqual(CartItem.objects.filter(cart__buyer=self.buyer).count(), 1)

    def test_expired_cutoff_slot_rejected_and_hidden_from_listing(self):
        now_ist = timezone.now().astimezone(IST_TZ)
        soon = (now_ist + timedelta(minutes=30)).time().replace(microsecond=0)
        later = (now_ist + timedelta(hours=3)).time().replace(microsecond=0)
        if later <= soon:
            # Handle late-night wrap cleanly by testing yesterday slot
            expired_slot = DeliverySlot.objects.create(
                slot_date=now_ist.date() - timedelta(days=1),
                window_code='evening',
                label='Evening',
                start_time=time(17, 0),
                end_time=time(20, 0),
                capacity=20,
                cutoff_hours=2,
            )
        else:
            expired_slot = DeliverySlot.objects.create(
                slot_date=now_ist.date(),
                window_code='custom',
                label='Soon',
                start_time=soon,
                end_time=later,
                capacity=20,
                cutoff_hours=2,
            )

        self.client.force_authenticate(user=self.buyer)
        list_res = self.client.get('/api/orders/delivery-slots/')
        self.assertEqual(list_res.status_code, 200)
        returned_ids = [s['id'] for s in list_res.data['results']]
        self.assertNotIn(expired_slot.id, returned_ids)
        self.assertIn(self.slot.id, returned_ids)

        with self.assertRaises(ValidationError):
            DeliverySlotService.reserve_slot_for_order(expired_slot.id)

    def test_single_item_cancel_keeps_slot_and_full_cancel_releases_once(self):
        self._add_to_cart(self.p1, 1)
        self._add_to_cart(self.p2, 1)
        self.client.force_authenticate(user=self.buyer)
        order_res = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': '12 MG Road, Pune, MH',
                'payment_method': 'cod',
                'delivery_slot_id': self.slot.id,
            },
            format='json',
        )
        order_id = order_res.data['id']
        items = list(OrderItem.objects.filter(order_id=order_id).order_by('id'))
        self.assertEqual(len(items), 2)

        # Cancel first item only — slot MUST remain reserved
        OrderService.transition_order_item_status(items[0].id, 'cancelled', self.buyer)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.reserved_count, 1)

        # Cancel second item — whole order becomes cancelled, slot MUST release once
        OrderService.transition_order_item_status(items[1].id, 'cancelled', self.buyer)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.reserved_count, 0)

        # Repeated release attempt must NOT go negative
        order = Order.objects.get(pk=order_id)
        self.assertTrue(order.delivery_slot_released)
        OrderService.cancel_order(order_id, self.buyer) if order.status in ('pending', 'processing') else None
        self.assertFalse(DeliverySlotService.release_slot_for_order(order))
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.reserved_count, 0)

    def test_multi_farmer_shipment_isolation_rbac_and_safe_url_validation(self):
        self._add_to_cart(self.p1, 1)
        self._add_to_cart(self.p2, 1)
        self.client.force_authenticate(user=self.buyer)
        order_res = self.client.post(
            '/api/orders/orders/',
            {'delivery_address': '12 MG Road, Pune, MH', 'payment_method': 'cod'},
            format='json',
        )
        order_id = order_res.data['id']
        item1 = OrderItem.objects.get(order_id=order_id, farmer=self.farmer1)
        item2 = OrderItem.objects.get(order_id=order_id, farmer=self.farmer2)

        # Farmer1 accepts & ships with tracking details
        self.client.force_authenticate(user=self.farmer1)
        self.client.post(f'/api/orders/order-items/{item1.id}/transition_status/', {'status': 'processing'}, format='json')
        ship_res = self.client.post(
            f'/api/orders/order-items/{item1.id}/transition_status/',
            {
                'status': 'shipped',
                'courier_name': 'BlueDart',
                'tracking_number': 'BD123456',
                'tracking_url': 'https://track.example.com/BD123456',
                'shipment_notes': 'Packed in chilled crate',
            },
            format='json',
        )
        self.assertEqual(ship_res.status_code, 200)
        self.assertEqual(ship_res.data['courier_name'], 'BlueDart')
        self.assertIsNotNone(ship_res.data['dispatched_at'])

        # Reject javascript: tracking URL
        bad_url_res = self.client.patch(
            f'/api/orders/order-items/{item1.id}/shipment/',
            {'tracking_url': 'javascript:alert(1)'},
            format='json',
        )
        self.assertEqual(bad_url_res.status_code, 400)

        # Update tracking info without changing status
        upd_res = self.client.patch(
            f'/api/orders/order-items/{item1.id}/shipment/',
            {'tracking_number': 'BD999999'},
            format='json',
        )
        self.assertEqual(upd_res.status_code, 200)
        self.assertEqual(upd_res.data['status'], 'shipped')
        self.assertEqual(upd_res.data['tracking_number'], 'BD999999')
        self.assertTrue(Notification.objects.filter(user=self.buyer, data__kind='shipment_updated').exists())

        # Farmer2's item must remain isolated
        item2.refresh_from_db()
        self.assertEqual(item2.status, 'pending')
        self.assertEqual(item2.courier_name, '')
        self.assertEqual(item2.tracking_number, '')

        # Cross-farmer shipment edit blocked (403)
        self.client.force_authenticate(user=self.farmer2)
        self.assertEqual(
            self.client.patch(
                f'/api/orders/order-items/{item1.id}/shipment/',
                {'tracking_number': 'HACK'},
                format='json',
            ).status_code,
            403,
        )

        # Buyer shipment edit blocked (403); Buyer confirms delivery -> delivered_at set
        self.client.force_authenticate(user=self.buyer)
        self.assertEqual(
            self.client.patch(
                f'/api/orders/order-items/{item1.id}/shipment/',
                {'tracking_number': 'BUYER'},
                format='json',
            ).status_code,
            403,
        )
        deliv_res = self.client.post(
            f'/api/orders/order-items/{item1.id}/transition_status/',
            {'status': 'delivered'},
            format='json',
        )
        self.assertEqual(deliv_res.status_code, 200)
        self.assertIsNotNone(deliv_res.data['delivered_at'])

        # Delivered item rejects further shipment edits (400)
        self.client.force_authenticate(user=self.farmer1)
        self.assertEqual(
            self.client.patch(
                f'/api/orders/order-items/{item1.id}/shipment/',
                {'tracking_number': 'LATE'},
                format='json',
            ).status_code,
            400,
        )
        self.assertGreaterEqual(OrderItemShipmentEvent.objects.filter(order_item=item1).count(), 3)

    def test_admin_slot_generation_command_and_rbac(self):
        # Non-admin blocked
        self.client.force_authenticate(user=self.buyer)
        self.assertEqual(self.client.get('/api/orders/admin/delivery-slots/').status_code, 403)
        self.client.force_authenticate(user=self.farmer1)
        self.assertEqual(self.client.post('/api/orders/admin/delivery-slots/generate/', {'days': 3}, format='json').status_code, 403)

        # Admin generate & idempotent management command
        self.client.force_authenticate(user=self.admin)
        gen = self.client.post(
            '/api/orders/admin/delivery-slots/generate/',
            {'days': 2, 'capacity': 20, 'cutoff_hours': 2, 'start_date': str(self.tomorrow_ist + timedelta(days=2))},
            format='json',
        )
        self.assertEqual(gen.status_code, 200)
        self.assertEqual(gen.data['created'], 6)

        call_command('ensure_delivery_slots', '--days=3', '--capacity=20')
        before = DeliverySlot.objects.count()
        call_command('ensure_delivery_slots', '--days=3', '--capacity=20')
        self.assertEqual(DeliverySlot.objects.count(), before)

        # Cannot reduce capacity below reserved_count
        self.slot.reserved_count = 1
        self.slot.save()
        bad_patch = self.client.patch(
            f'/api/orders/admin/delivery-slots/{self.slot.id}/',
            {'capacity': 0},
            format='json',
        )
        self.assertEqual(bad_patch.status_code, 400)
