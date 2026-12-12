from datetime import date, timedelta
from decimal import Decimal
import threading
from zoneinfo import ZoneInfo
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.db import connections
from django.test import TestCase, TransactionTestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from crops.models import CropFollower, CropGrowth, CropReservation, Waitlist
from notifications.models import Notification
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


class CeleryAutomationAndWaitlistTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.ist_tz = ZoneInfo('Asia/Kolkata')
        self.today_ist = timezone.localdate(timezone=self.ist_tz)
        self.farmer = User.objects.create_user(
            username='auto_farmer',
            email='auto_farmer@example.com',
            password='Password123!',
            first_name='Auto',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer1 = User.objects.create_user(
            username='auto_buyer1',
            email='auto_buyer1@example.com',
            password='Password123!',
            first_name='Wait',
            last_name='One',
            user_type='buyer',
            gender='female',
        )
        self.buyer2 = User.objects.create_user(
            username='auto_buyer2',
            email='auto_buyer2@example.com',
            password='Password123!',
            first_name='Wait',
            last_name='Two',
            user_type='buyer',
            gender='male',
        )
        self.buyer3 = User.objects.create_user(
            username='auto_buyer3',
            email='auto_buyer3@example.com',
            password='Password123!',
            first_name='Wait',
            last_name='Three',
            user_type='buyer',
            gender='female',
        )
        self.category = Category.objects.create(name='Grains', slug='grains-auto')
        self.product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Sharbati Wheat',
            description='Heirloom wheat',
            price=Decimal('60.00'),
            stock_quantity=0,
            is_available=True,
        )

    def test_celery_beat_schedule_uses_ist_expected_times(self):
        self.assertEqual(settings.CELERY_TIMEZONE, 'Asia/Kolkata')
        schedule = settings.CELERY_BEAT_SCHEDULE
        self.assertIn('check-upcoming-harvests-daily', schedule)
        self.assertIn('generate-daily-analytics-snapshot', schedule)

        harvest_cfg = schedule['check-upcoming-harvests-daily']
        self.assertEqual(harvest_cfg['task'], 'crops.tasks.check_upcoming_harvests')
        self.assertEqual(harvest_cfg['schedule'].hour, {8})
        self.assertEqual(harvest_cfg['schedule'].minute, {0})

        snapshot_cfg = schedule['generate-daily-analytics-snapshot']
        self.assertEqual(snapshot_cfg['task'], 'analytics.tasks.generate_daily_snapshot')
        self.assertEqual(snapshot_cfg['schedule'].hour, {0})
        self.assertEqual(snapshot_cfg['schedule'].minute, {5})

    def test_harvest_reminders_deduplicate_same_day_reruns(self):
        from crops.tasks import check_upcoming_harvests

        crop_7d = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.product,
            sowing_date=self.today_ist - timedelta(days=30),
            expected_harvest_date=self.today_ist + timedelta(days=7),
            expected_quantity=Decimal('20.00'),
            available_quantity=Decimal('20.00'),
            stage='GROWING',
        )
        CropFollower.objects.create(buyer=self.buyer1, crop_growth=crop_7d)

        prod_3d = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Barley',
            description='Fresh barley',
            price=Decimal('50.00'),
            stock_quantity=0,
        )
        CropGrowth.objects.create(
            farmer=self.farmer,
            product=prod_3d,
            sowing_date=self.today_ist - timedelta(days=40),
            expected_harvest_date=self.today_ist + timedelta(days=3),
            expected_quantity=Decimal('15.00'),
            available_quantity=Decimal('15.00'),
            stage='NEAR_HARVEST',
        )

        prod_0d = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Millet',
            description='Bajra millet',
            price=Decimal('45.00'),
            stock_quantity=0,
        )
        CropGrowth.objects.create(
            farmer=self.farmer,
            product=prod_0d,
            sowing_date=self.today_ist - timedelta(days=50),
            expected_harvest_date=self.today_ist,
            expected_quantity=Decimal('12.00'),
            available_quantity=Decimal('12.00'),
            stage='NEAR_HARVEST',
        )

        first_created = check_upcoming_harvests.delay().get()
        second_created = check_upcoming_harvests.delay().get()

        # 3 farmer reminders (7d, 3d, 0d) + 1 buyer 7d follower reminder = 4
        self.assertEqual(first_created, 4)
        self.assertEqual(second_created, 0)
        self.assertEqual(Notification.objects.filter(user=self.farmer, notification_type='harvest_reminder').count(), 3)
        self.assertEqual(Notification.objects.filter(user=self.buyer1, notification_type='buyer_alert').count(), 1)
        self.assertEqual(len(mail.outbox), 0)

    def test_waitlist_partial_capacity_repeated_cancels_and_rejoin_lifecycle(self):
        from crops.tasks import notify_waitlist_for_crop

        crop = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.product,
            sowing_date=self.today_ist - timedelta(days=20),
            expected_harvest_date=self.today_ist + timedelta(days=15),
            expected_quantity=Decimal('20.00'),
            available_quantity=Decimal('10.00'),
            stage='GROWING',
        )
        # Buyer3 reserves 5 and another 5 so capacity hits 0
        self.client.force_authenticate(user=self.buyer3)
        res1_resp = self.client.post(f'/api/crops/{crop.id}/reserve/', {'quantity': '5.00'}, format='json')
        res2_resp = self.client.post(f'/api/crops/{crop.id}/reserve/', {'quantity': '5.00'}, format='json')
        self.assertEqual(res1_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res2_resp.status_code, status.HTTP_201_CREATED)
        res1_id = res1_resp.data['id']
        res2_id = res2_resp.data['id']

        crop.refresh_from_db()
        self.assertEqual(crop.available_quantity, Decimal('0.00'))

        # Waitlist FIFO: Buyer1 (5), Buyer2 (8), Buyer3 (4)
        self.client.force_authenticate(user=self.buyer1)
        self.assertEqual(
            self.client.post(f'/api/products/products/{self.product.slug}/waitlist/', {'quantity': '5.00'}, format='json').status_code,
            status.HTTP_201_CREATED,
        )
        self.client.force_authenticate(user=self.buyer2)
        self.assertEqual(
            self.client.post(f'/api/products/products/{self.product.slug}/waitlist/', {'quantity': '8.00'}, format='json').status_code,
            status.HTTP_201_CREATED,
        )
        self.client.force_authenticate(user=self.buyer3)
        self.assertEqual(
            self.client.post(f'/api/products/products/{self.product.slug}/waitlist/', {'quantity': '4.00'}, format='json').status_code,
            status.HTTP_201_CREATED,
        )

        # Clear reservation-creation system notifications to isolate waitlist alerts
        Notification.objects.all().delete()

        # 1. Farmer rejects res1 (5.00 freed) inside captureOnCommitCallbacks
        self.client.force_authenticate(user=self.farmer)
        with self.captureOnCommitCallbacks(execute=True):
            rej_resp = self.client.post(f'/api/crops/reservations/{res1_id}/reject/')
        self.assertEqual(rej_resp.status_code, status.HTTP_200_OK)

        w1 = Waitlist.objects.get(buyer=self.buyer1, crop_growth=crop)
        w2 = Waitlist.objects.get(buyer=self.buyer2, crop_growth=crop)
        w3 = Waitlist.objects.get(buyer=self.buyer3, crop_growth=crop)
        # Only Buyer1 (5 <= 5) notified; Buyer2 (8) & Buyer3 (4) remain unnotified
        self.assertTrue(w1.notified)
        self.assertIsNotNone(w1.notified_at)
        self.assertFalse(w2.notified)
        self.assertFalse(w3.notified)
        self.assertEqual(Notification.objects.filter(user=self.buyer1, notification_type='buyer_alert').count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.buyer2, notification_type='buyer_alert').count(), 0)
        self.assertEqual(Notification.objects.filter(user=self.buyer3, notification_type='buyer_alert').count(), 0)

        # 2. Repeated/duplicate run with no new stock must NOT notify anyone else
        extra = notify_waitlist_for_crop.delay(crop.id).get()
        self.assertEqual(extra, 0)
        w3.refresh_from_db()
        self.assertFalse(w3.notified)

        # 3. Second cancellation (res2 = 5.00 freed -> total 10.00 available, 5.00 unredeemed -> 5.00 open)
        # Buyer2 wants 8.00 (> 5.00 open) -> skipped; Buyer3 wants 4.00 (<= 5.00) -> notified once!
        self.client.force_authenticate(user=self.buyer3)
        with self.captureOnCommitCallbacks(execute=True):
            can_resp = self.client.post(f'/api/crops/reservations/{res2_id}/cancel/')
        self.assertEqual(can_resp.status_code, status.HTTP_200_OK)

        w1.refresh_from_db()
        w2.refresh_from_db()
        w3.refresh_from_db()
        self.assertTrue(w1.notified)
        self.assertFalse(w2.notified)
        self.assertTrue(w3.notified)
        self.assertEqual(Notification.objects.filter(user=self.buyer1, notification_type='buyer_alert').count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.buyer2, notification_type='buyer_alert').count(), 0)
        self.assertEqual(Notification.objects.filter(user=self.buyer3, notification_type='buyer_alert').count(), 1)

        # 4. Buyer1 rejoins waitlist after previous notification cycle -> resets notified=False
        self.client.force_authenticate(user=self.buyer1)
        rejoin_resp = self.client.post(
            f'/api/products/products/{self.product.slug}/waitlist/',
            {'quantity': '1.00'},
            format='json',
        )
        self.assertEqual(rejoin_resp.status_code, status.HTTP_201_CREATED)
        w1.refresh_from_db()
        self.assertFalse(w1.notified)
        self.assertIsNone(w1.notified_at)

        # Harvest transitions remaining 10.00 to Product.stock_quantity and triggers waitlist on_commit
        # Available=10, unredeemed=(w3=4), remaining=6 -> notifies Buyer1 (1.00) & Buyer2? (6 < 8 so Buyer2 waits)
        self.client.force_authenticate(user=self.farmer)
        with self.captureOnCommitCallbacks(execute=True):
            harv_resp = self.client.post(
                f'/api/crops/{crop.id}/update_stage/',
                {'stage': 'HARVESTED'},
                format='json',
            )
        self.assertEqual(harv_resp.status_code, status.HTTP_200_OK)
        w1.refresh_from_db()
        w2.refresh_from_db()
        self.assertTrue(w1.notified)
        self.assertFalse(w2.notified)
        self.assertEqual(Notification.objects.filter(user=self.buyer1, notification_type='buyer_alert').count(), 2)

        # Re-open harvested product stock directly (10 -> 20) -> Buyer2 (8 <= remaining 15) gets notified!
        with self.captureOnCommitCallbacks(execute=True):
            upd_resp = self.client.patch(
                f'/api/products/products/{self.product.slug}/',
                {'stock_quantity': 20},
                format='json',
            )
        self.assertEqual(upd_resp.status_code, status.HTTP_200_OK)
        w2.refresh_from_db()
        self.assertTrue(w2.notified)
        self.assertEqual(Notification.objects.filter(user=self.buyer2, notification_type='buyer_alert').count(), 1)
        self.assertEqual(len(mail.outbox), 0)

    def test_prebooking_order_cancellation_triggers_waitlist_on_commit(self):
        from orders.models import Order

        crop = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.product,
            sowing_date=self.today_ist - timedelta(days=10),
            expected_harvest_date=self.today_ist + timedelta(days=20),
            expected_quantity=Decimal('10.00'),
            available_quantity=Decimal('4.00'),
            stage='GROWING',
        )
        # Buyer1 books all 4 via Cart Checkout
        self.client.force_authenticate(user=self.buyer1)
        self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.product.id, 'quantity': 4, 'is_prebooking': True},
            format='json',
        )
        order_resp = self.client.post(
            '/api/orders/orders/',
            {'delivery_address': '10 Market Rd', 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(order_resp.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(pk=order_resp.data['id'])

        # Buyer2 waitlists for 3
        self.client.force_authenticate(user=self.buyer2)
        self.client.post(f'/api/products/products/{self.product.slug}/waitlist/', {'quantity': '3.00'}, format='json')
        Notification.objects.all().delete()

        # Buyer1 cancels order -> restores capacity inside transaction and notifies Buyer2 on_commit
        self.client.force_authenticate(user=self.buyer1)
        with self.captureOnCommitCallbacks(execute=True):
            cancel_resp = self.client.patch(f'/api/orders/orders/{order.id}/cancel/')
        self.assertEqual(cancel_resp.status_code, status.HTTP_200_OK)

        crop.refresh_from_db()
        self.assertEqual(crop.available_quantity, Decimal('4.00'))
        w2 = Waitlist.objects.get(buyer=self.buyer2, crop_growth=crop)
        self.assertTrue(w2.notified)
        self.assertEqual(Notification.objects.filter(user=self.buyer2, notification_type='buyer_alert').count(), 1)
        self.assertEqual(len(mail.outbox), 0)


class WaitlistConcurrencyTests(TransactionTestCase):
    def test_concurrent_waitlist_workers_serialize_with_row_locks_without_duplicate_alerts(self):
        from crops.tasks import notify_waitlist_for_crop

        farmer = User.objects.create_user(
            username='conc_farmer',
            email='conc_farmer@example.com',
            password='Password123!',
            first_name='Conc',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        buyer_a = User.objects.create_user(
            username='conc_buyer_a',
            email='conc_buyer_a@example.com',
            password='Password123!',
            first_name='Buyer',
            last_name='A',
            user_type='buyer',
            gender='female',
        )
        buyer_b = User.objects.create_user(
            username='conc_buyer_b',
            email='conc_buyer_b@example.com',
            password='Password123!',
            first_name='Buyer',
            last_name='B',
            user_type='buyer',
            gender='male',
        )
        cat = Category.objects.create(name='Conc Cat', slug='conc-cat')
        prod = Product.objects.create(
            farmer=farmer,
            category=cat,
            name='Conc Tomatoes',
            description='Concurrent test produce',
            price=Decimal('40.00'),
            stock_quantity=0,
        )
        crop = CropGrowth.objects.create(
            farmer=farmer,
            product=prod,
            sowing_date=date.today() - timedelta(days=20),
            expected_harvest_date=date.today() + timedelta(days=10),
            expected_quantity=Decimal('10.00'),
            available_quantity=Decimal('5.00'),
            stage='GROWING',
        )
        Waitlist.objects.create(buyer=buyer_a, crop_growth=crop, quantity=Decimal('5.00'))
        Waitlist.objects.create(buyer=buyer_b, crop_growth=crop, quantity=Decimal('5.00'))

        results = []
        errors = []
        barrier = threading.Barrier(2)

        def worker():
            try:
                barrier.wait(timeout=5)
                res = notify_waitlist_for_crop.run(crop.id)
                results.append(res)
            except Exception as exc:
                errors.append(exc)
            finally:
                connections.close_all()

        t1 = threading.Thread(target=worker)
        t2 = threading.Thread(target=worker)
        t1.start()
        t2.start()
        t1.join(timeout=10)
        t2.join(timeout=10)

        self.assertEqual(errors, [])
        self.assertEqual(sorted(results), [0, 1])
        self.assertEqual(Notification.objects.filter(notification_type='buyer_alert').count(), 1)
        self.assertTrue(Waitlist.objects.get(buyer=buyer_a, crop_growth=crop).notified)
        self.assertFalse(Waitlist.objects.get(buyer=buyer_b, crop_growth=crop).notified)


class CropPlanningCutoffTests(TestCase):
    """P7-CRP-01 tests: Pre-book cutoff enforcement across cart/checkout/direct/reorder & planning summary."""

    def setUp(self):
        self.client = APIClient()
        self.today_ist = timezone.localdate(timezone=ZoneInfo('Asia/Kolkata'))
        self.cat = Category.objects.create(name='Planning Grains', slug='planning-grains', is_active=True)
        self.farmer = User.objects.create_user(
            username='crp_farmer', email='crp_f@test.com', password='Password123!', user_type='farmer'
        )
        self.buyer = User.objects.create_user(
            username='crp_buyer', email='crp_b@test.com', password='Password123!', user_type='buyer'
        )
        self.prod = Product.objects.create(
            farmer=self.farmer,
            category=self.cat,
            name='Rabi Wheat',
            description='Organic wheat.',
            price=Decimal('65.00'),
            stock_quantity=0,
            is_available=True,
        )
        self.crop = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.prod,
            sowing_date=self.today_ist - timedelta(days=40),
            expected_harvest_date=self.today_ist + timedelta(days=2),
            expected_quantity=Decimal('50.00'),
            available_quantity=Decimal('50.00'),
            stage='GROWING',
            prebook_cutoff_days=3,  # closed 3 days before harvest -> already within cutoff!
        )

    def test_prebook_cutoff_blocks_cart_add_and_direct_reserve_and_exposes_flags(self):
        # ProductSerializer exposes cutoff flags & disables is_prebookable once within cutoff
        prod_res = self.client.get(f'/api/products/products/{self.prod.slug}/')
        self.assertEqual(prod_res.status_code, status.HTTP_200_OK)
        self.assertTrue(prod_res.data['is_prebook_cutoff_reached'])
        self.assertFalse(prod_res.data['is_prebookable'])
        self.assertEqual(prod_res.data['prebook_cutoff_days'], 3)

        # Buyer blocked from Cart add-item when cutoff passed
        self.client.force_authenticate(user=self.buyer)
        cart_res = self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.prod.id, 'quantity': 2, 'is_prebooking': True},
            format='json',
        )
        self.assertEqual(cart_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Buyer blocked from direct crop reservation endpoint
        direct_res = self.client.post(
            f'/api/crops/{self.crop.id}/reserve/',
            {'quantity': 2},
            format='json',
        )
        self.assertEqual(direct_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_prebook_cutoff_allows_early_cart_then_blocks_late_checkout_and_exposes_planning_summary(self):
        # Set cutoff to 1 day (2 days left -> currently open)
        self.crop.prebook_cutoff_days = 1
        self.crop.save(update_fields=['prebook_cutoff_days'])

        self.client.force_authenticate(user=self.buyer)
        add_res = self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.prod.id, 'quantity': 2, 'is_prebooking': True},
            format='json',
        )
        self.assertEqual(add_res.status_code, status.HTTP_201_CREATED)

        # Farmer tightens cutoff to 5 days before harvest while item sits in cart -> PATCH cart item & checkout block cleanly
        self.crop.prebook_cutoff_days = 5
        self.crop.save(update_fields=['prebook_cutoff_days'])

        cart_item_id = add_res.data['id']
        patch_res = self.client.patch(
            f'/api/orders/cart-items/{cart_item_id}/',
            {'quantity': 3},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_400_BAD_REQUEST)

        order_res = self.client.post(
            '/api/orders/orders/',
            {'delivery_address': 'Nashik Road 12', 'payment_method': 'cod'},
            format='json',
        )
        self.assertEqual(order_res.status_code, status.HTTP_400_BAD_REQUEST)

        # RBAC & accuracy of GET /api/crops/planning-summary/
        self.assertEqual(self.client.get('/api/crops/planning-summary/').status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(user=self.farmer)
        plan_res = self.client.get('/api/crops/planning-summary/')
        self.assertEqual(plan_res.status_code, status.HTTP_200_OK)
        self.assertEqual(plan_res.data['summary']['active_batches'], 1)
        self.assertEqual(plan_res.data['summary']['upcoming_7d_batches'], 1)
        self.assertEqual(plan_res.data['summary']['cutoff_locked_batches'], 1)
        self.assertTrue(plan_res.data['timeline'][0]['is_prebook_cutoff_reached'])


