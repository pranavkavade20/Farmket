from datetime import date, timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from crops.models import CropGrowth, CropReservation
from products.models import Category, Product

User = get_user_model()


class CropReservationAtomicTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.farmer = User.objects.create_user(
            username='crop_farmer',
            email='crop_farmer@example.com',
            password='Password123!',
            first_name='Crop',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='crop_buyer',
            email='crop_buyer@example.com',
            password='Password123!',
            first_name='Crop',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.category = Category.objects.create(name='Pulses', slug='pulses')
        self.product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Organic Moong',
            description='Pre-book green gram',
            price='140.00',
            stock_quantity=0,
            is_available=True,
        )
        self.crop = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.product,
            sowing_date=date.today() - timedelta(days=20),
            expected_harvest_date=date.today() + timedelta(days=25),
            expected_quantity=Decimal('20.00'),
            available_quantity=Decimal('10.00'),
            stage='GROWING',
        )

    def test_reserve_and_reject_preserve_decimal_capacity_and_guard_double_reject(self):
        self.client.force_authenticate(user=self.buyer)

        # Reject fractional quantity > available
        res_over = self.client.post(
            f'/api/crops/{self.crop.id}/reserve/',
            {'quantity': '10.50'},
            format='json',
        )
        self.assertEqual(res_over.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid fractional reservation
        res_ok = self.client.post(
            f'/api/crops/{self.crop.id}/reserve/',
            {'quantity': '2.50'},
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)
        self.crop.refresh_from_db()
        self.assertEqual(self.crop.available_quantity, Decimal('7.50'))
        reservation_id = res_ok.data['id']

        # Farmer rejects reservation -> capacity restored atomically once
        self.client.force_authenticate(user=self.farmer)
        res_reject = self.client.post(f'/api/crops/reservations/{reservation_id}/reject/')
        self.assertEqual(res_reject.status_code, status.HTTP_200_OK)
        self.crop.refresh_from_db()
        self.assertEqual(self.crop.available_quantity, Decimal('10.00'))

        # Second reject must fail without double-restoring available_quantity
        res_reject_again = self.client.post(f'/api/crops/reservations/{reservation_id}/reject/')
        self.assertEqual(res_reject_again.status_code, status.HTTP_400_BAD_REQUEST)
        self.crop.refresh_from_db()
        self.assertEqual(self.crop.available_quantity, Decimal('10.00'))

        reservation = CropReservation.objects.get(pk=reservation_id)
        self.assertEqual(reservation.reservation_status, 'CANCELLED')

    def test_rejecting_order_linked_reservation_syncs_order_and_harvest_completion_uses_order_id(self):
        from orders.models import Order, OrderItem

        # 1. Cart prebook order created -> reject reservation cancels linked order item & restores capacity once
        self.client.force_authenticate(user=self.buyer)
        self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.product.id, 'quantity': 3, 'is_prebooking': True},
            format='json',
        )
        res_order_1 = self.client.post(
            '/api/orders/orders/',
            {'delivery_address': '21 Harvest Lane', 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(res_order_1.status_code, status.HTTP_201_CREATED)
        order1 = Order.objects.get(pk=res_order_1.data['id'])
        res1 = CropReservation.objects.get(order=order1, crop_growth=self.crop)

        self.crop.refresh_from_db()
        self.assertEqual(self.crop.available_quantity, Decimal('7.00'))

        self.client.force_authenticate(user=self.farmer)
        res_rej = self.client.post(f'/api/crops/reservations/{res1.id}/reject/')
        self.assertEqual(res_rej.status_code, status.HTTP_200_OK)

        order1.refresh_from_db()
        item1 = order1.items.first()
        self.crop.refresh_from_db()
        self.assertEqual(item1.status, 'cancelled')
        self.assertEqual(order1.status, 'cancelled')
        self.assertEqual(self.crop.available_quantity, Decimal('10.00'))

        # Buyer cancelling already-synced order must fail cleanly with no double restoration
        self.client.force_authenticate(user=self.buyer)
        res_cancel_order = self.client.patch(f'/api/orders/orders/{order1.id}/cancel/')
        self.assertEqual(res_cancel_order.status_code, status.HTTP_400_BAD_REQUEST)
        self.crop.refresh_from_db()
        self.assertEqual(self.crop.available_quantity, Decimal('10.00'))

        # 2. Active second prebook order -> transition stage HARVESTED updates reservation & item cleanly
        self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.product.id, 'quantity': 4, 'is_prebooking': True},
            format='json',
        )
        res_order_2 = self.client.post(
            '/api/orders/orders/',
            {'delivery_address': '21 Harvest Lane', 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(res_order_2.status_code, status.HTTP_201_CREATED)
        order2 = Order.objects.get(pk=res_order_2.data['id'])
        res2 = CropReservation.objects.get(order=order2, crop_growth=self.crop)

        self.client.force_authenticate(user=self.farmer)
        res_harvest = self.client.post(
            f'/api/crops/{self.crop.id}/update_stage/',
            {'stage': 'HARVESTED', 'remarks': 'Ready for dispatch'},
            format='json',
        )
        self.assertEqual(res_harvest.status_code, status.HTTP_200_OK)

        res2.refresh_from_db()
        item2 = OrderItem.objects.get(order=order2)
        self.product.refresh_from_db()
        self.assertEqual(res2.reservation_status, 'COMPLETED')
        self.assertFalse(item2.is_prebooking)
        self.assertEqual(self.product.stock_quantity, 6)

