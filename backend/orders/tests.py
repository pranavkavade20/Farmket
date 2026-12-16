from datetime import date, timedelta
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from crops.models import CropGrowth
from products.models import Category, Product

User = get_user_model()


class OrderContractSerializationTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.farmer = User.objects.create_user(
            username='ord_farmer',
            email='ord_farmer@example.com',
            password='Password123!',
            first_name='Ord',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='ord_buyer',
            email='ord_buyer@example.com',
            password='Password123!',
            first_name='Ord',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.category = Category.objects.create(name='Grains', slug='grains')

        self.ready_product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Basmati Rice',
            description='Aged basmati',
            price='120.00',
            stock_quantity=25,
            is_available=True,
        )
        self.prebook_product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Winter Wheat',
            description='Pre-book wheat',
            price='80.00',
            stock_quantity=0,
            is_available=True,
        )
        self.crop_growth = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.prebook_product,
            sowing_date=date.today() - timedelta(days=15),
            expected_harvest_date=date.today() + timedelta(days=30),
            expected_quantity=100,
            available_quantity=60,
            stage='GROWING',
        )

    def test_cart_item_serializer_exposes_prebooking_and_crop_growth_read_only(self):
        self.client.force_authenticate(user=self.buyer)

        res_ready = self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.ready_product.id, 'quantity': 2, 'is_prebooking': False},
            format='json',
        )
        self.assertEqual(res_ready.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res_ready.data['is_prebooking'])
        self.assertIsNone(res_ready.data['crop_growth'])

        res_pre = self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.prebook_product.id, 'quantity': 3, 'is_prebooking': True},
            format='json',
        )
        self.assertEqual(res_pre.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res_pre.data['is_prebooking'])
        self.assertEqual(res_pre.data['crop_growth'], self.crop_growth.id)

        # GET cart returns both fields on nested items
        res_cart = self.client.get('/api/orders/carts/')
        self.assertEqual(res_cart.status_code, status.HTTP_200_OK)
        items_by_prod = {item['product']: item for item in res_cart.data['items']}
        self.assertFalse(items_by_prod[self.ready_product.id]['is_prebooking'])
        self.assertIsNone(items_by_prod[self.ready_product.id]['crop_growth'])
        self.assertTrue(items_by_prod[self.prebook_product.id]['is_prebooking'])
        self.assertEqual(items_by_prod[self.prebook_product.id]['crop_growth'], self.crop_growth.id)

        # PATCH cart-item cannot override read-only is_prebooking / crop_growth
        ready_item_id = items_by_prod[self.ready_product.id]['id']
        res_patch = self.client.patch(
            f'/api/orders/cart-items/{ready_item_id}/',
            {'quantity': 4, 'is_prebooking': True, 'crop_growth': self.crop_growth.id},
            format='json',
        )
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(res_patch.data['quantity'], 4)
        self.assertFalse(res_patch.data['is_prebooking'])
        self.assertIsNone(res_patch.data['crop_growth'])

    def test_prebooked_order_item_serializes_crop_growth_details_without_error(self):
        self.client.force_authenticate(user=self.buyer)

        self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.ready_product.id, 'quantity': 1, 'is_prebooking': False},
            format='json',
        )
        self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.prebook_product.id, 'quantity': 4, 'is_prebooking': True},
            format='json',
        )

        res_order = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': '42 Green Valley Road, Nashik 422001',
                'payment_method': 'cod',
            },
            format='json',
        )
        self.assertEqual(res_order.status_code, status.HTTP_201_CREATED)

        order_id = res_order.data['id']
        res_detail = self.client.get(f'/api/orders/orders/{order_id}/')
        self.assertEqual(res_detail.status_code, status.HTTP_200_OK)

        items_by_prod = {item['product']: item for item in res_detail.data['items']}
        self.assertIsNone(items_by_prod[self.ready_product.id]['crop_growth_details'])

        pre_details = items_by_prod[self.prebook_product.id]['crop_growth_details']
        self.assertIsNotNone(pre_details)
        self.assertEqual(pre_details['id'], self.crop_growth.id)
        self.assertEqual(pre_details['current_stage'], 'GROWING')
        self.assertEqual(pre_details['stage'], 'GROWING')
        self.assertEqual(pre_details['sow_date'], str(self.crop_growth.sowing_date))
        self.assertEqual(pre_details['sowing_date'], str(self.crop_growth.sowing_date))
        self.assertEqual(
            pre_details['expected_harvest_date'],
            str(self.crop_growth.expected_harvest_date),
        )

        # Farmer can also retrieve the pre-booked order without AttributeError
        self.client.force_authenticate(user=self.farmer)
        res_farmer_detail = self.client.get(f'/api/orders/orders/{order_id}/')
        self.assertEqual(res_farmer_detail.status_code, status.HTTP_200_OK)

    def test_crop_growth_detail_endpoint_matches_frontend_url(self):
        res = self.client.get(f'/api/crops/{self.crop_growth.id}/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['id'], self.crop_growth.id)
        self.assertEqual(res.data['stage'], 'GROWING')
        self.assertIn('stage_history', res.data)

    def test_checkout_validates_bounds_and_rolls_back_on_insufficient_stock(self):
        from decimal import Decimal

        self.client.force_authenticate(user=self.buyer)

        # Reject invalid or exceeding cart quantities
        res_bad_qty = self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.ready_product.id, 'quantity': 'abc', 'is_prebooking': False},
            format='json',
        )
        self.assertEqual(res_bad_qty.status_code, status.HTTP_400_BAD_REQUEST)

        res_over_stock = self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.ready_product.id, 'quantity': 999, 'is_prebooking': False},
            format='json',
        )
        self.assertEqual(res_over_stock.status_code, status.HTTP_400_BAD_REQUEST)

        # Add valid quantities for ready product and prebook product
        res_add_ready = self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.ready_product.id, 'quantity': 3, 'is_prebooking': False},
            format='json',
        )
        self.assertEqual(res_add_ready.status_code, status.HTTP_201_CREATED)

        res_add_pre = self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.prebook_product.id, 'quantity': 5, 'is_prebooking': True},
            format='json',
        )
        self.assertEqual(res_add_pre.status_code, status.HTTP_201_CREATED)

        # Simulate concurrent stock depletion of the second item before checkout
        self.crop_growth.available_quantity = Decimal('2.00')
        self.crop_growth.save(update_fields=['available_quantity'])

        res_fail = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': '42 Green Valley Road, Nashik 422001',
                'payment_method': 'cod',
            },
            format='json',
        )
        self.assertEqual(res_fail.status_code, status.HTTP_400_BAD_REQUEST)

        # Atomic transaction rolled back the ready product stock deduction too
        self.ready_product.refresh_from_db()
        self.crop_growth.refresh_from_db()
        self.assertEqual(self.ready_product.stock_quantity, 25)
        self.assertEqual(self.crop_growth.available_quantity, Decimal('2.00'))

        # Restore fractional capacity and verify atomic decimal deduction on checkout
        self.crop_growth.available_quantity = Decimal('60.50')
        self.crop_growth.save(update_fields=['available_quantity'])

        res_ok = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': '42 Green Valley Road, Nashik 422001',
                'payment_method': 'cod',
            },
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)
        self.ready_product.refresh_from_db()
        self.crop_growth.refresh_from_db()
        self.assertEqual(self.ready_product.stock_quantity, 22)
        self.assertEqual(self.crop_growth.available_quantity, Decimal('55.50'))

    def test_order_cancel_synchronizes_stock_and_prebook_reservation_without_double_restore(self):
        from decimal import Decimal
        from crops.models import CropReservation

        self.client.force_authenticate(user=self.buyer)
        self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.ready_product.id, 'quantity': 3, 'is_prebooking': False},
            format='json',
        )
        self.client.post(
            '/api/orders/carts/add-item/',
            {'product_id': self.prebook_product.id, 'quantity': 5, 'is_prebooking': True},
            format='json',
        )

        res_order = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': '42 Green Valley Road, Nashik 422001',
                'payment_method': 'cod',
            },
            format='json',
        )
        self.assertEqual(res_order.status_code, status.HTTP_201_CREATED)
        order_id = res_order.data['id']

        linked_res = CropReservation.objects.get(order_id=order_id, crop_growth=self.crop_growth)
        self.assertEqual(linked_res.reservation_status, 'CONFIRMED')

        # Cancel entire order -> restores ready stock and prebook capacity once, marks reservation CANCELLED
        res_cancel = self.client.patch(f'/api/orders/orders/{order_id}/cancel/')
        self.assertEqual(res_cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(res_cancel.data['status'], 'cancelled')

        self.ready_product.refresh_from_db()
        self.crop_growth.refresh_from_db()
        linked_res.refresh_from_db()
        self.assertEqual(self.ready_product.stock_quantity, 25)
        self.assertEqual(self.crop_growth.available_quantity, Decimal('60.00'))
        self.assertEqual(linked_res.reservation_status, 'CANCELLED')

        # Re-cancelling the order or rejecting the already-cancelled reservation must fail cleanly with zero double restore
        res_cancel_again = self.client.patch(f'/api/orders/orders/{order_id}/cancel/')
        self.assertEqual(res_cancel_again.status_code, status.HTTP_400_BAD_REQUEST)

        self.client.force_authenticate(user=self.farmer)
        res_reject_linked = self.client.post(f'/api/crops/reservations/{linked_res.id}/reject/')
        self.assertEqual(res_reject_linked.status_code, status.HTTP_400_BAD_REQUEST)

        self.ready_product.refresh_from_db()
        self.crop_growth.refresh_from_db()
        self.assertEqual(self.ready_product.stock_quantity, 25)
        self.assertEqual(self.crop_growth.available_quantity, Decimal('60.00'))


class PaymentAndInvoiceTests(TestCase):
    def setUp(self):
        from decimal import Decimal
        self.client = APIClient()
        self.Decimal = Decimal

        self.admin = User.objects.create_user(
            username='pay_admin',
            email='pay_admin@example.com',
            password='Password123!',
            first_name='Pay',
            last_name='Admin',
            user_type='admin',
            is_staff=True,
            gender='others',
        )
        self.farmer = User.objects.create_user(
            username='pay_farmer',
            email='pay_farmer@example.com',
            password='Password123!',
            first_name='Pay',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='pay_buyer',
            email='pay_buyer@example.com',
            password='Password123!',
            first_name='Pay',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.other_buyer = User.objects.create_user(
            username='pay_buyer2',
            email='pay_buyer2@example.com',
            password='Password123!',
            first_name='Other',
            last_name='Buyer',
            user_type='buyer',
            gender='male',
        )
        self.category = Category.objects.create(name='Produce', slug='pay-produce')
        self.tomato = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Heirloom Tomato',
            description='Fresh vine tomatoes',
            price='150.00',
            stock_quantity=20,
            is_available=True,
        )
        self.prebook_crop_product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Golden Corn',
            description='Sweet harvest corn',
            price='100.00',
            stock_quantity=0,
            is_available=True,
        )
        self.crop_growth = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.prebook_crop_product,
            sowing_date=date.today() - timedelta(days=20),
            expected_harvest_date=date.today() + timedelta(days=25),
            expected_quantity=100,
            available_quantity=40,
            stage='GROWING',
        )

    def _add_and_place(self, payment_method='online', items=None):
        items = items or [{'product_id': self.tomato.id, 'quantity': 2, 'is_prebooking': False}]
        self.client.force_authenticate(user=self.buyer)
        for entry in items:
            res = self.client.post('/api/orders/carts/add-item/', entry, format='json')
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        res_order = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': '12 Farm Lane, Nashik 422001',
                'payment_method': payment_method,
            },
            format='json',
        )
        self.assertEqual(res_order.status_code, status.HTTP_201_CREATED)
        return res_order.data

    def test_cod_lifecycle_marks_paid_and_issues_invoice_only_on_delivery(self):
        from orders.models import Invoice

        order_data = self._add_and_place(payment_method='cod')
        order_id = order_data['id']
        item_id = order_data['items'][0]['id']
        self.assertEqual(order_data['payment_status'], 'cod_pending')
        self.assertNotIn('payment_session', order_data)

        # Invoice unavailable before delivery confirmation
        res_inv_early = self.client.get(f'/api/orders/orders/{order_id}/invoice/')
        self.assertEqual(res_inv_early.status_code, status.HTTP_404_NOT_FOUND)

        # Farmer can immediately accept and ship COD orders
        self.client.force_authenticate(user=self.farmer)
        self.assertEqual(
            self.client.post(f'/api/orders/order-items/{item_id}/transition_status/', {'status': 'processing'}, format='json').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.post(f'/api/orders/order-items/{item_id}/transition_status/', {'status': 'shipped'}, format='json').status_code,
            status.HTTP_200_OK,
        )

        # Buyer confirms delivery -> order delivered, but COD payment MUST stay cod_pending without invoice!
        self.client.force_authenticate(user=self.buyer)
        res_delivered = self.client.post(
            f'/api/orders/order-items/{item_id}/transition_status/',
            {'status': 'delivered'},
            format='json',
        )
        self.assertEqual(res_delivered.status_code, status.HTTP_200_OK)

        order_detail = self.client.get(f'/api/orders/orders/{order_id}/').data
        self.assertEqual(order_detail['status'], 'delivered')
        self.assertEqual(order_detail['payment_status'], 'cod_pending')
        self.assertIsNone(order_detail['paid_at'])
        self.assertFalse(Invoice.objects.filter(order_id=order_id).exists())
        self.assertEqual(
            self.client.get(f'/api/orders/orders/{order_id}/invoice/').status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Buyer cannot self-confirm COD cash collection
        res_buyer_cod = self.client.post(f'/api/orders/orders/{order_id}/confirm-cod-payment/')
        self.assertEqual(res_buyer_cod.status_code, status.HTTP_403_FORBIDDEN)

        # Owning Farmer confirms cash collection -> marks paid, records audit, issues PDF invoice
        self.client.force_authenticate(user=self.farmer)
        res_confirm = self.client.post(f'/api/orders/orders/{order_id}/confirm-cod-payment/')
        self.assertEqual(res_confirm.status_code, status.HTTP_200_OK)
        self.assertEqual(res_confirm.data['payment_status'], 'paid')
        self.assertIsNotNone(res_confirm.data['paid_at'])
        self.assertIsNotNone(res_confirm.data['cod_collected_at'])
        self.assertEqual(res_confirm.data['cod_collected_by'], self.farmer.id)
        self.assertTrue(Invoice.objects.filter(order_id=order_id).exists())

        self.client.force_authenticate(user=self.buyer)
        res_pdf = self.client.get(f'/api/orders/orders/{order_id}/invoice/download/')
        self.assertEqual(res_pdf.status_code, status.HTTP_200_OK)
        self.assertEqual(res_pdf['Content-Type'], 'application/pdf')
        self.assertTrue(res_pdf.content.startswith(b'%PDF-'))

    def test_sandbox_success_farmer_guard_signature_tamper_and_idempotency(self):
        from orders.models import Order, PaymentTransaction

        order_data = self._add_and_place(payment_method='upi')
        order_id = order_data['id']
        item_id = order_data['items'][0]['id']
        session = order_data['payment_session']
        self.assertEqual(order_data['payment_status'], 'pending_payment')
        self.assertTrue(session['sandbox_mode'])

        # Client cannot tamper payment_status via PATCH
        self.client.patch(f'/api/orders/orders/{order_id}/', {'payment_status': 'paid'}, format='json')
        self.assertEqual(Order.objects.get(pk=order_id).payment_status, 'pending_payment')

        # Farmer cannot accept unpaid digital order
        self.client.force_authenticate(user=self.farmer)
        res_accept_blocked = self.client.post(
            f'/api/orders/order-items/{item_id}/transition_status/',
            {'status': 'processing'},
            format='json',
        )
        self.assertEqual(res_accept_blocked.status_code, status.HTTP_400_BAD_REQUEST)

        # Tampered checkout signature rejected
        self.client.force_authenticate(user=self.buyer)
        res_bad_sig = self.client.post(
            '/api/orders/payments/verify/',
            {
                'provider_order_id': session['provider_order_id'],
                'provider_payment_id': 'sbx_pay_forged123',
                'provider_signature': 'deadbeef' * 8,
            },
            format='json',
        )
        self.assertEqual(res_bad_sig.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Order.objects.get(pk=order_id).payment_status, 'pending_payment')

        # Complete via Sandbox endpoint (generates signed HMAC & delegates to verify_payment)
        res_complete = self.client.post(
            '/api/orders/payments/sandbox/complete/',
            {'provider_order_id': session['provider_order_id'], 'outcome': 'success'},
            format='json',
        )
        self.assertEqual(res_complete.status_code, status.HTTP_200_OK)
        self.assertEqual(res_complete.data['order']['payment_status'], 'paid')
        self.assertIsNotNone(res_complete.data['invoice'])

        # Replaying sandbox complete / verify is idempotent
        tx = PaymentTransaction.objects.get(provider_order_id=session['provider_order_id'])
        res_replay = self.client.post(
            '/api/orders/payments/verify/',
            {
                'provider_order_id': tx.provider_order_id,
                'provider_payment_id': tx.provider_payment_id,
                'provider_signature': tx.provider_signature,
            },
            format='json',
        )
        self.assertEqual(res_replay.status_code, status.HTTP_200_OK)
        self.assertEqual(PaymentTransaction.objects.filter(order_id=order_id, status='paid').count(), 1)

        # Farmer can now accept!
        self.client.force_authenticate(user=self.farmer)
        res_accept_ok = self.client.post(
            f'/api/orders/order-items/{item_id}/transition_status/',
            {'status': 'processing'},
            format='json',
        )
        self.assertEqual(res_accept_ok.status_code, status.HTTP_200_OK)

    def test_payment_failure_cancellation_and_retry_flow(self):
        order_data = self._add_and_place(payment_method='online')
        order_id = order_data['id']
        session1 = order_data['payment_session']

        # Simulate failure
        res_fail = self.client.post(
            '/api/orders/payments/sandbox/complete/',
            {
                'provider_order_id': session1['provider_order_id'],
                'outcome': 'failed',
                'failure_reason': 'Bank declined',
            },
            format='json',
        )
        self.assertEqual(res_fail.status_code, status.HTTP_200_OK)
        self.assertEqual(res_fail.data['order']['payment_status'], 'failed')

        # Retry creates a new PaymentTransaction
        res_retry = self.client.post(f'/api/orders/orders/{order_id}/retry-payment/')
        self.assertEqual(res_retry.status_code, status.HTTP_200_OK)
        session2 = res_retry.data['payment_session']
        self.assertNotEqual(session2['provider_order_id'], session1['provider_order_id'])
        self.assertEqual(res_retry.data['payment_status'], 'pending_payment')

        # Complete second attempt successfully
        res_ok = self.client.post(
            '/api/orders/payments/sandbox/complete/',
            {'provider_order_id': session2['provider_order_id'], 'outcome': 'success'},
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(res_ok.data['order']['payment_status'], 'paid')

    def test_webhook_hmac_verification_and_replay_idempotency(self):
        import json
        from orders.models import Order, PaymentWebhookEvent
        from services.payment_service import SandboxPaymentAdapter

        order_data = self._add_and_place(payment_method='online')
        order_id = order_data['id']
        provider_order_id = order_data['payment_session']['provider_order_id']

        raw_payload = json.dumps({
            'event': 'payment.captured',
            'payload': {
                'payment': {
                    'entity': {
                        'id': 'sbx_pay_webhook_99',
                        'order_id': provider_order_id,
                    }
                }
            },
        }).encode('utf-8')

        # Invalid signature rejected
        self.client.force_authenticate(user=None)
        res_bad = self.client.post(
            '/api/orders/payments/webhook/',
            data=raw_payload,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE='invalid-sig',
            HTTP_X_RAZORPAY_EVENT_ID='evt_test_001',
        )
        self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(PaymentWebhookEvent.objects.filter(signature_valid=False).exists())
        self.assertEqual(Order.objects.get(pk=order_id).payment_status, 'pending_payment')

        # Valid HMAC marks order paid & issues invoice
        valid_sig = SandboxPaymentAdapter().sign_webhook_payload(raw_payload)
        res_ok = self.client.post(
            '/api/orders/payments/webhook/',
            data=raw_payload,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=valid_sig,
            HTTP_X_RAZORPAY_EVENT_ID='evt_test_001',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(res_ok.data['status'], 'processed')
        self.assertEqual(Order.objects.get(pk=order_id).payment_status, 'paid')

        # Exact replay returns idempotent duplicate
        res_dup = self.client.post(
            '/api/orders/payments/webhook/',
            data=raw_payload,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=valid_sig,
            HTTP_X_RAZORPAY_EVENT_ID='evt_test_001',
        )
        self.assertEqual(res_dup.status_code, status.HTTP_200_OK)
        self.assertEqual(res_dup.data['status'], 'duplicate')

    def test_sandbox_strictly_blocked_when_not_debug_and_not_testing(self):
        from django.test import override_settings

        order_data = self._add_and_place(payment_method='online')
        provider_order_id = order_data['payment_session']['provider_order_id']

        with override_settings(DEBUG=False, TESTING=False, PAYMENT_PROVIDER='sandbox'):
            res_complete = self.client.post(
                '/api/orders/payments/sandbox/complete/',
                {'provider_order_id': provider_order_id, 'outcome': 'success'},
                format='json',
            )
            self.assertEqual(res_complete.status_code, status.HTTP_403_FORBIDDEN)

            # Checkout also refuses sandbox creation in prod settings
            self.client.post(
                '/api/orders/carts/add-item/',
                {'product_id': self.tomato.id, 'quantity': 1, 'is_prebooking': False},
                format='json',
            )
            res_checkout = self.client.post(
                '/api/orders/orders/',
                {
                    'delivery_address': '12 Farm Lane, Nashik 422001',
                    'payment_method': 'online',
                },
                format='json',
            )
            self.assertEqual(res_checkout.status_code, status.HTTP_403_FORBIDDEN)

    def test_partial_prebooking_refund_full_refund_and_failed_refund_admin_retry(self):
        from unittest.mock import patch
        from crops.models import CropReservation
        from orders.models import Order, Refund
        from services.payment_service import PaymentGatewayError, SandboxPaymentAdapter

        order_data = self._add_and_place(
            payment_method='online',
            items=[
                {'product_id': self.tomato.id, 'quantity': 2, 'is_prebooking': False},       # 300.00
                {'product_id': self.prebook_crop_product.id, 'quantity': 2, 'is_prebooking': True},  # 200.00
            ],
        )
        order_id = order_data['id']
        provider_order_id = order_data['payment_session']['provider_order_id']

        # Pay 500.00
        self.client.post(
            '/api/orders/payments/sandbox/complete/',
            {'provider_order_id': provider_order_id, 'outcome': 'success'},
            format='json',
        )

        # Farmer rejects the prebooking reservation -> partial refund of 200.00 & capacity restored once
        res_obj = CropReservation.objects.get(order_id=order_id, crop_growth=self.crop_growth)
        self.client.force_authenticate(user=self.farmer)
        res_reject = self.client.post(f'/api/crops/reservations/{res_obj.id}/reject/')
        self.assertEqual(res_reject.status_code, status.HTTP_200_OK)

        order = Order.objects.get(pk=order_id)
        self.crop_growth.refresh_from_db()
        self.assertEqual(self.crop_growth.available_quantity, self.Decimal('40.00'))
        self.assertEqual(order.payment_status, 'partially_refunded')
        self.assertEqual(order.refunded_amount, self.Decimal('200.00'))
        self.assertEqual(Refund.objects.filter(order=order, status='processed').count(), 1)

        # Simulate transient gateway error when cancelling remaining order item
        self.client.force_authenticate(user=self.buyer)
        with patch.object(
            SandboxPaymentAdapter,
            'refund_payment',
            side_effect=PaymentGatewayError('Upstream gateway timeout'),
        ):
            res_cancel = self.client.patch(f'/api/orders/orders/{order_id}/cancel/')
            self.assertEqual(res_cancel.status_code, status.HTTP_200_OK)

        # Inventory must still be restored once, and a failed refund record created
        self.tomato.refresh_from_db()
        self.assertEqual(self.tomato.stock_quantity, 20)
        failed_refund = Refund.objects.get(order=order, status='failed')
        self.assertEqual(failed_refund.amount, self.Decimal('300.00'))

        # Non-admin cannot retry refund
        res_retry_forbidden = self.client.post(f'/api/orders/refunds/{failed_refund.id}/retry/')
        self.assertEqual(res_retry_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Admin retries failed refund -> processes remaining 300.00 -> order becomes 'refunded' (500.00)
        self.client.force_authenticate(user=self.admin)
        res_retry_admin = self.client.post(f'/api/orders/refunds/{failed_refund.id}/retry/')
        self.assertEqual(res_retry_admin.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, 'refunded')
        self.assertEqual(order.refunded_amount, self.Decimal('500.00'))
        self.assertEqual(Refund.objects.filter(order=order).count(), 2)

    def test_invoice_and_transaction_rbac_and_signed_download_link(self):
        order_data = self._add_and_place(payment_method='online')
        order_id = order_data['id']
        provider_order_id = order_data['payment_session']['provider_order_id']
        self.client.post(
            '/api/orders/payments/sandbox/complete/',
            {'provider_order_id': provider_order_id, 'outcome': 'success'},
            format='json',
        )

        # Farmer CANNOT view buyer's consolidated invoice or transaction log
        self.client.force_authenticate(user=self.farmer)
        farmer_order = self.client.get(f'/api/orders/orders/{order_id}/').data
        self.assertIsNone(farmer_order['invoice_number'])
        self.assertEqual(farmer_order['transactions'], [])
        self.assertEqual(farmer_order['payment_status'], 'paid')
        self.assertEqual(self.client.get(f'/api/orders/orders/{order_id}/invoice/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(f'/api/orders/orders/{order_id}/invoice/download/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(f'/api/orders/orders/{order_id}/transactions/').status_code, status.HTTP_403_FORBIDDEN)

        # Unrelated buyer blocked
        self.client.force_authenticate(user=self.other_buyer)
        self.assertEqual(self.client.get(f'/api/orders/orders/{order_id}/invoice/download/').status_code, status.HTTP_403_FORBIDDEN)

        # Admin allowed
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get(f'/api/orders/orders/{order_id}/invoice/download/').status_code, status.HTTP_200_OK)

        # Buyer can mint short-lived signed download link for Mobile WebBrowser and download without auth header
        self.client.force_authenticate(user=self.buyer)
        link_res = self.client.post(f'/api/orders/orders/{order_id}/invoice/download-link/')
        self.assertEqual(link_res.status_code, status.HTTP_200_OK)
        signed_url = link_res.data['download_url']

        self.client.force_authenticate(user=None)
        anon_without_token = self.client.get(f'/api/orders/orders/{order_id}/invoice/download/')
        self.assertEqual(anon_without_token.status_code, status.HTTP_401_UNAUTHORIZED)

        signed_pdf_res = self.client.get(signed_url)
        self.assertEqual(signed_pdf_res.status_code, status.HTTP_200_OK)
        self.assertTrue(signed_pdf_res.content.startswith(b'%PDF-'))

        tampered_res = self.client.get(f'/api/orders/orders/{order_id}/invoice/download/?token=tampered:token')
        self.assertEqual(tampered_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_multi_farmer_partial_cod_delivery_and_collection_isolation(self):
        farmer2 = User.objects.create_user(
            username='pay_farmer2',
            email='pay_farmer2@example.com',
            password='Password123!',
            first_name='Second',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        prod2 = Product.objects.create(
            farmer=farmer2,
            category=self.category,
            name='Farm Honey',
            description='Pure wild honey',
            price='200.00',
            stock_quantity=10,
            is_available=True,
        )

        order_data = self._add_and_place(
            payment_method='cod',
            items=[
                {'product_id': self.tomato.id, 'quantity': 2, 'is_prebooking': False},
                {'product_id': prod2.id, 'quantity': 1, 'is_prebooking': False},
            ],
        )
        order_id = order_data['id']
        item1 = next(i for i in order_data['items'] if i['farmer'] == self.farmer.id)
        item2 = next(i for i in order_data['items'] if i['farmer'] == farmer2.id)

        # Farmer 1 accepts, ships, Buyer marks item 1 delivered
        self.client.force_authenticate(user=self.farmer)
        self.client.post(f"/api/orders/order-items/{item1['id']}/transition_status/", {'status': 'processing'}, format='json')
        self.client.post(f"/api/orders/order-items/{item1['id']}/transition_status/", {'status': 'shipped'}, format='json')
        self.client.force_authenticate(user=self.buyer)
        self.client.post(f"/api/orders/order-items/{item1['id']}/transition_status/", {'status': 'delivered'}, format='json')

        # Farmer 1 cannot confirm item 2 belonging to Farmer 2
        self.client.force_authenticate(user=self.farmer)
        res_cross = self.client.post(
            f'/api/orders/orders/{order_id}/confirm-cod-payment/',
            {'item_ids': [item2['id']]},
            format='json',
        )
        self.assertEqual(res_cross.status_code, status.HTTP_403_FORBIDDEN)

        # Farmer 1 confirms item 1 collection -> order remains cod_pending until item 2 is collected
        res_f1_ok = self.client.post(f'/api/orders/orders/{order_id}/confirm-cod-payment/')
        self.assertEqual(res_f1_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(res_f1_ok.data['payment_status'], 'cod_pending')

        # Farmer 2 delivers and confirms item 2 -> order becomes paid & invoice issued
        self.client.force_authenticate(user=farmer2)
        self.client.post(f"/api/orders/order-items/{item2['id']}/transition_status/", {'status': 'processing'}, format='json')
        self.client.post(f"/api/orders/order-items/{item2['id']}/transition_status/", {'status': 'shipped'}, format='json')
        self.client.force_authenticate(user=self.buyer)
        self.client.post(f"/api/orders/order-items/{item2['id']}/transition_status/", {'status': 'delivered'}, format='json')

        self.client.force_authenticate(user=farmer2)
        res_f2_ok = self.client.post(f'/api/orders/orders/{order_id}/confirm-cod-payment/')
        self.assertEqual(res_f2_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(res_f2_ok.data['payment_status'], 'paid')
        self.assertIsNotNone(res_f2_ok.data['paid_at'])

    def test_mixed_delivered_and_cancelled_cod_order_settles_delivered_amount_only(self):
        from orders.models import Invoice

        order_data = self._add_and_place(
            payment_method='cod',
            items=[
                {'product_id': self.tomato.id, 'quantity': 2, 'is_prebooking': False},               # 300.00
                {'product_id': self.prebook_crop_product.id, 'quantity': 2, 'is_prebooking': True},  # 200.00
            ],
        )
        order_id = order_data['id']
        ready_item = next(i for i in order_data['items'] if not i['is_prebooking'])
        pre_item = next(i for i in order_data['items'] if i['is_prebooking'])

        # Cancel prebook item, deliver ready item
        self.client.force_authenticate(user=self.farmer)
        self.client.post(f"/api/orders/order-items/{pre_item['id']}/transition_status/", {'status': 'cancelled'}, format='json')
        self.client.post(f"/api/orders/order-items/{ready_item['id']}/transition_status/", {'status': 'processing'}, format='json')
        self.client.post(f"/api/orders/order-items/{ready_item['id']}/transition_status/", {'status': 'shipped'}, format='json')
        self.client.force_authenticate(user=self.buyer)
        self.client.post(f"/api/orders/order-items/{ready_item['id']}/transition_status/", {'status': 'delivered'}, format='json')

        # Mixed delivered + cancelled order MUST report status='delivered'
        order_detail = self.client.get(f'/api/orders/orders/{order_id}/').data
        self.assertEqual(order_detail['status'], 'delivered')
        self.assertEqual(order_detail['payment_status'], 'cod_pending')

        # Farmer confirms cash collection -> settles COD as paid with Invoice total = 300.00 (not 500.00)
        self.client.force_authenticate(user=self.farmer)
        res_collect = self.client.post(f'/api/orders/orders/{order_id}/confirm-cod-payment/')
        self.assertEqual(res_collect.status_code, status.HTTP_200_OK)
        self.assertEqual(res_collect.data['payment_status'], 'paid')

        inv = Invoice.objects.get(order_id=order_id)
        self.assertEqual(inv.total_amount, self.Decimal('300.00'))

    def test_invoice_pdf_escapes_xml_special_characters(self):
        self.buyer.first_name = 'A & B'
        self.buyer.last_name = '<VIP>'
        self.buyer.save(update_fields=['first_name', 'last_name'])

        special_prod = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Tomato & Basil <Organic>',
            description='Vine grown',
            price='120.00',
            stock_quantity=10,
            is_available=True,
        )
        self.client.force_authenticate(user=self.buyer)
        self.client.post('/api/orders/carts/add-item/', {'product_id': special_prod.id, 'quantity': 1}, format='json')
        order_res = self.client.post(
            '/api/orders/orders/',
            {
                'delivery_address': 'Plot 4 & 5 <East Wing> > Gate #2, Nashik',
                'payment_method': 'online',
            },
            format='json',
        )
        order_id = order_res.data['id']
        provider_order_id = order_res.data['payment_session']['provider_order_id']
        self.client.post(
            '/api/orders/payments/sandbox/complete/',
            {'provider_order_id': provider_order_id, 'outcome': 'success'},
            format='json',
        )

        res_pdf = self.client.get(f'/api/orders/orders/{order_id}/invoice/download/')
        self.assertEqual(res_pdf.status_code, status.HTTP_200_OK)
        self.assertTrue(res_pdf.content.startswith(b'%PDF-'))

    def test_late_webhook_preserves_partially_refunded_and_validates_signature_first(self):
        import json
        from orders.models import Order
        from services.payment_service import SandboxPaymentAdapter

        order_data = self._add_and_place(
            payment_method='online',
            items=[
                {'product_id': self.tomato.id, 'quantity': 2, 'is_prebooking': False},               # 300.00
                {'product_id': self.prebook_crop_product.id, 'quantity': 2, 'is_prebooking': True},  # 200.00
            ],
        )
        order_id = order_data['id']
        provider_order_id = order_data['payment_session']['provider_order_id']
        pre_item = next(i for i in order_data['items'] if i['is_prebooking'])

        # Synchronous verify + partial item refund
        self.client.post(
            '/api/orders/payments/sandbox/complete/',
            {'provider_order_id': provider_order_id, 'outcome': 'success'},
            format='json',
        )
        self.client.force_authenticate(user=self.farmer)
        self.client.post(f"/api/orders/order-items/{pre_item['id']}/transition_status/", {'status': 'cancelled'}, format='json')
        self.assertEqual(Order.objects.get(pk=order_id).payment_status, 'partially_refunded')

        # Late payment.captured webhook MUST NOT downgrade partially_refunded back to paid
        raw_payload = json.dumps({
            'event': 'payment.captured',
            'payload': {'payment': {'entity': {'id': 'sbx_pay_late1', 'order_id': provider_order_id}}},
        }).encode('utf-8')
        sig = SandboxPaymentAdapter().sign_webhook_payload(raw_payload)
        self.client.force_authenticate(user=None)
        res_wh = self.client.post(
            '/api/orders/payments/webhook/',
            data=raw_payload,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=sig,
            HTTP_X_RAZORPAY_EVENT_ID='evt_late_01',
        )
        self.assertEqual(res_wh.status_code, status.HTTP_200_OK)
        self.assertEqual(Order.objects.get(pk=order_id).payment_status, 'partially_refunded')

        # Non-JSON garbage with invalid signature fails cleanly with 400 signature error (not JSON crash)
        res_garbage = self.client.post(
            '/api/orders/payments/webhook/',
            data=b'<<<not-json>>>',
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE='forged',
        )
        self.assertEqual(res_garbage.status_code, status.HTTP_400_BAD_REQUEST)

        # Mismatched provider query param rejected
        res_mismatch = self.client.post(
            '/api/orders/payments/webhook/?provider=razorpay',
            data=raw_payload,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=sig,
        )
        self.assertEqual(res_mismatch.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_failed_refund_filter_and_razorpay_mobile_hosted_checkout_contract(self):
        from unittest.mock import patch
        from django.test import override_settings
        from orders.models import Order, PaymentTransaction, Refund
        from services.payment_service import PaymentGatewayError, PaymentService, RazorpayGatewayAdapter, SandboxPaymentAdapter

        # Admin ?refund_status=failed filter check
        order_data = self._add_and_place(payment_method='online')
        order_id = order_data['id']
        provider_order_id = order_data['payment_session']['provider_order_id']
        self.client.post(
            '/api/orders/payments/sandbox/complete/',
            {'provider_order_id': provider_order_id, 'outcome': 'success'},
            format='json',
        )
        with patch.object(SandboxPaymentAdapter, 'refund_payment', side_effect=PaymentGatewayError('Timeout')):
            self.client.patch(f'/api/orders/orders/{order_id}/cancel/')
        self.assertTrue(Refund.objects.filter(order_id=order_id, status='failed').exists())

        self.client.force_authenticate(user=self.admin)
        res_filtered = self.client.get('/api/orders/orders/?refund_status=failed')
        self.assertEqual(res_filtered.status_code, status.HTTP_200_OK)
        filtered_ids = [o['id'] for o in res_filtered.data.get('results', res_filtered.data)]
        self.assertIn(order_id, filtered_ids)

        # Production Razorpay Mobile HostedCheckoutView contract (no live Razorpay network needed)
        rzp_order = Order.objects.create(
            buyer=self.buyer,
            payment_method='upi',
            payment_status='pending_payment',
            total_amount=self.Decimal('250.00'),
            delivery_address='77 Cloud St, Pune 411001',
        )
        rzp_tx = PaymentTransaction.objects.create(
            order=rzp_order,
            buyer=self.buyer,
            provider='razorpay',
            payment_method='upi',
            provider_order_id='order_rzp_mock_123',
            amount=self.Decimal('250.00'),
            currency='INR',
            status='created',
            idempotency_key='idem_rzp_mock_123',
            metadata={'key_id': 'rzp_test_public123'},
        )
        token = PaymentService.create_hosted_checkout_token(rzp_tx.provider_order_id, self.buyer.id)

        with override_settings(
            DEBUG=False,
            TESTING=False,
            PAYMENT_PROVIDER='razorpay',
            RAZORPAY_KEY_ID='rzp_test_public123',
            RAZORPAY_KEY_SECRET='rzp_secret_must_never_leak',
        ):
            self.client.force_authenticate(user=None)
            get_res = self.client.get(
                f'/api/orders/payments/hosted-checkout/{rzp_tx.provider_order_id}/?token={token}&redirect_uri=mobile://order/{rzp_order.id}'
            )
            self.assertEqual(get_res.status_code, status.HTTP_200_OK)
            html_content = get_res.content.decode('utf-8')
            self.assertIn('https://checkout.razorpay.com/v1/checkout.js', html_content)
            self.assertIn('rzp_test_public123', html_content)
            self.assertNotIn('rzp_secret_must_never_leak', html_content)

            # Compute valid Razorpay HMAC signature and submit hosted POST callback
            import hashlib
            import hmac
            rzp_pay_id = 'pay_rzp_mock_999'
            valid_rzp_sig = hmac.new(
                b'rzp_secret_must_never_leak',
                f'{rzp_tx.provider_order_id}|{rzp_pay_id}'.encode('utf-8'),
                hashlib.sha256,
            ).hexdigest()

            post_res = self.client.post(
                f'/api/orders/payments/hosted-checkout/{rzp_tx.provider_order_id}/',
                {
                    'token': token,
                    'outcome': 'verify',
                    'redirect_uri': f'mobile://order/{rzp_order.id}',
                    'razorpay_payment_id': rzp_pay_id,
                    'razorpay_signature': valid_rzp_sig,
                },
            )
            self.assertEqual(post_res.status_code, status.HTTP_302_FOUND)
            self.assertIn(f'mobile://order/{rzp_order.id}?payment_status=paid', post_res['Location'])
            rzp_order.refresh_from_db()
            self.assertEqual(rzp_order.payment_status, 'paid')
            # Suppress unused import warning cleanly
            self.assertIsNotNone(RazorpayGatewayAdapter)


class SafeReorderTests(PaymentAndInvoiceTests):
    def test_reorder_ownership_rbac_and_no_auto_order_or_payment(self):
        from orders.models import Order, PaymentTransaction

        order_data = self._add_and_place(
            payment_method='cod',
            items=[{'product_id': self.tomato.id, 'quantity': 2, 'is_prebooking': False}],
        )
        order_id = order_data['id']

        # Unauthenticated blocked (401)
        self.client.force_authenticate(user=None)
        self.assertEqual(
            self.client.post(f'/api/orders/orders/{order_id}/reorder/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Farmer (even owning item in this order) & Admin blocked (403)
        for non_buyer in (self.farmer, self.admin):
            self.client.force_authenticate(user=non_buyer)
            self.assertEqual(
                self.client.post(f'/api/orders/orders/{order_id}/reorder/').status_code,
                status.HTTP_403_FORBIDDEN,
            )

        # Other buyer cannot reorder another user's order
        self.client.force_authenticate(user=self.other_buyer)
        self.assertIn(
            self.client.post(f'/api/orders/orders/{order_id}/reorder/').status_code,
            (status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND),
        )

        # Price increases since purchase; stock stays 18 -> reorder adds at NEW live price without creating new Order/Payment
        original_price = str(self.tomato.price)
        self.tomato.price = self.Decimal('195.00')
        self.tomato.save(update_fields=['price'])

        before_orders = Order.objects.count()
        before_txs = PaymentTransaction.objects.count()
        self.client.force_authenticate(user=self.buyer)
        res = self.client.post(f'/api/orders/orders/{order_id}/reorder/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['status'], 'partial_reorder')  # because price changed
        self.assertEqual(res.data['added_count'], 1)
        self.assertEqual(len(res.data['adjusted_items']), 1)
        self.assertTrue(res.data['adjusted_items'][0]['price_changed'])
        self.assertEqual(res.data['adjusted_items'][0]['previous_price'], original_price)
        self.assertEqual(res.data['adjusted_items'][0]['current_price'], '195.00')
        self.assertEqual(res.data['cart']['items'][0]['quantity'], 2)
        self.assertEqual(self.Decimal(str(res.data['cart']['total_price'])), self.Decimal('390.00'))

        # Verify NO new order or payment transaction was created
        self.assertEqual(Order.objects.count(), before_orders)
        self.assertEqual(PaymentTransaction.objects.count(), before_txs)

    def test_reorder_partial_availability_moq_and_stock_clamping(self):
        paused_prod = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Seasonal Corn',
            description='Paused later',
            price='60.00',
            stock_quantity=10,
            is_available=True,
        )
        limited_prod = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Limited Mint',
            description='Low stock later',
            price='30.00',
            stock_quantity=10,
            minimum_order=2,
            is_available=True,
        )

        order_data = self._add_and_place(
            payment_method='cod',
            items=[
                {'product_id': paused_prod.id, 'quantity': 2, 'is_prebooking': False},
                {'product_id': limited_prod.id, 'quantity': 6, 'is_prebooking': False},
                {'product_id': self.tomato.id, 'quantity': 3, 'is_prebooking': False},
            ],
        )
        order_id = order_data['id']

        # Mutate live inventory after historical purchase:
        # 1. paused_prod deactivated -> skipped ('unavailable')
        paused_prod.is_available = False
        paused_prod.save(update_fields=['is_available'])
        # 2. limited_prod drops to stock 3 (< requested 6, >= MOQ 2) -> clamped to 3
        limited_prod.stock_quantity = 3
        limited_prod.save(update_fields=['stock_quantity'])
        # 3. tomato drops to 0 stock -> skipped ('out_of_stock')
        self.tomato.stock_quantity = 0
        self.tomato.save(update_fields=['stock_quantity'])

        self.client.force_authenticate(user=self.buyer)
        res = self.client.post(f'/api/orders/orders/{order_id}/reorder/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['status'], 'partial_reorder')
        self.assertEqual(res.data['added_count'], 1)
        self.assertEqual(res.data['skipped_count'], 2)

        added = res.data['added_items'][0]
        self.assertEqual(added['product_id'], limited_prod.id)
        self.assertEqual(added['added_quantity'], 3)
        self.assertTrue(added['quantity_adjusted'])

        reasons = {s['product_id']: s['reason_code'] for s in res.data['skipped_items']}
        self.assertEqual(reasons[paused_prod.id], 'unavailable')
        self.assertEqual(reasons[self.tomato.id], 'out_of_stock')

        # Repeating reorder when cart already holds max stock (3) skips gracefully
        res_again = self.client.post(f'/api/orders/orders/{order_id}/reorder/')
        self.assertEqual(res_again.status_code, status.HTTP_200_OK)
        self.assertEqual(res_again.data['status'], 'unavailable')
        self.assertEqual(res_again.data['added_count'], 0)
        reasons_again = {s['product_id']: s['reason_code'] for s in res_again.data['skipped_items']}
        self.assertEqual(reasons_again[limited_prod.id], 'max_cart_stock_reached')

    def test_reorder_repeated_idempotency_moq_increase_prebook_and_mode_conflict(self):
        from datetime import timedelta
        from django.utils import timezone
        from crops.models import CropGrowth
        from orders.models import Cart, CartItem

        prebook_prod = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Winter Mango',
            description='Upcoming mango harvest',
            price='120.00',
            stock_quantity=0,
            minimum_order=2,
            is_available=True,
        )
        growth = CropGrowth.objects.create(
            farmer=self.farmer,
            product=prebook_prod,
            stage='GROWING',
            sowing_date=timezone.localdate(),
            expected_harvest_date=timezone.localdate() + timedelta(days=20),
            expected_quantity=self.Decimal('25.00'),
            available_quantity=self.Decimal('10.00'),
        )

        # Place an initial ready-stock order + pre-book order separately
        ready_order = self._add_and_place(
            payment_method='cod',
            items=[{'product_id': self.tomato.id, 'quantity': 2, 'is_prebooking': False}],
        )
        prebook_order = self._add_and_place(
            payment_method='cod',
            items=[{'product_id': prebook_prod.id, 'quantity': 2, 'is_prebooking': True}],
        )

        self.client.force_authenticate(user=self.buyer)

        # 1. Repeated reorder of plentiful ready stock does NOT inflate cart quantity beyond ordered qty
        first_res = self.client.post(f"/api/orders/orders/{ready_order['id']}/reorder/")
        self.assertEqual(first_res.status_code, status.HTTP_200_OK)
        self.assertEqual(first_res.data['added_count'], 1)
        self.assertEqual(first_res.data['cart']['items'][0]['quantity'], 2)

        repeat_res = self.client.post(f"/api/orders/orders/{ready_order['id']}/reorder/")
        self.assertEqual(repeat_res.status_code, status.HTTP_200_OK)
        self.assertEqual(repeat_res.data['added_count'], 0)
        self.assertEqual(repeat_res.data['skipped_items'][0]['reason_code'], 'already_in_cart')
        self.assertEqual(CartItem.objects.get(cart__buyer=self.buyer, product=self.tomato).quantity, 2)

        # 2. Switching CartItem to prebook on self.tomato causes cart_mode_conflict cleanly on reorder
        CartItem.objects.filter(cart__buyer=self.buyer, product=self.tomato).update(
            is_prebooking=True,
            crop_growth=growth,
        )
        conflict_res = self.client.post(f"/api/orders/orders/{ready_order['id']}/reorder/")
        self.assertEqual(conflict_res.status_code, status.HTTP_200_OK)
        self.assertEqual(conflict_res.data['added_count'], 0)
        self.assertEqual(conflict_res.data['skipped_items'][0]['reason_code'], 'cart_mode_conflict')
        Cart.objects.get(buyer=self.buyer).items.all().delete()

        # 3. Prebook MOQ increase (2 -> 3) adjusts up cleanly when capacity (8 >= 3) permits
        prebook_prod.minimum_order = 3
        prebook_prod.save(update_fields=['minimum_order'])
        pre_res = self.client.post(f"/api/orders/orders/{prebook_order['id']}/reorder/")
        self.assertEqual(pre_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pre_res.data['added_count'], 1)
        self.assertTrue(pre_res.data['added_items'][0]['is_prebooking'])
        self.assertTrue(pre_res.data['added_items'][0]['quantity_adjusted'])
        self.assertEqual(pre_res.data['added_items'][0]['final_cart_quantity'], 3)
        Cart.objects.get(buyer=self.buyer).items.all().delete()

        # 4. Harvested crop growth with 0 ready stock skips safely as out_of_stock
        growth.stage = 'HARVESTED'
        growth.save(update_fields=['stage'])
        harvested_res = self.client.post(f"/api/orders/orders/{prebook_order['id']}/reorder/")
        self.assertEqual(harvested_res.status_code, status.HTTP_200_OK)
        self.assertEqual(harvested_res.data['added_count'], 0)
        self.assertEqual(harvested_res.data['skipped_items'][0]['reason_code'], 'out_of_stock')

        # 5. Suspended farmer listing skips cleanly as unavailable
        self.tomato.farmer.is_active = False
        self.tomato.farmer.save(update_fields=['is_active'])
        susp_res = self.client.post(f"/api/orders/orders/{ready_order['id']}/reorder/")
        self.assertEqual(susp_res.status_code, status.HTTP_200_OK)
        self.assertEqual(susp_res.data['skipped_items'][0]['reason_code'], 'unavailable')


class FarmerOrderVisibilityAndPaginationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.farmer1 = User.objects.create_user(
            username='vis_farmer1',
            email='vis_farmer1@example.com',
            password='Password123!',
            first_name='Vis',
            last_name='FarmerOne',
            user_type='farmer',
            gender='male',
        )
        self.farmer2 = User.objects.create_user(
            username='vis_farmer2',
            email='vis_farmer2@example.com',
            password='Password123!',
            first_name='Vis',
            last_name='FarmerTwo',
            user_type='farmer',
            gender='female',
        )
        self.buyer = User.objects.create_user(
            username='vis_buyer',
            email='vis_buyer@example.com',
            password='Password123!',
            first_name='Vis',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        cat = Category.objects.create(name='Produce', slug='vis-produce')
        self.prod1 = Product.objects.create(
            farmer=self.farmer1,
            category=cat,
            name='Vis Onion',
            description='Fresh',
            price='30.00',
            stock_quantity=200,
            is_available=True,
        )
        self.prod2 = Product.objects.create(
            farmer=self.farmer2,
            category=cat,
            name='Vis Potato',
            description='Fresh',
            price='20.00',
            stock_quantity=200,
            is_available=True,
        )

    def test_farmer_receives_scoped_orders_and_page_size_returns_more_than_ten(self):
        self.client.force_authenticate(user=self.buyer)

        # Create 12 COD orders (first one contains items from BOTH farmers)
        for idx in range(12):
            self.client.post(
                '/api/orders/carts/add-item/',
                {'product_id': self.prod1.id, 'quantity': 1, 'is_prebooking': False},
                format='json',
            )
            if idx == 0:
                self.client.post(
                    '/api/orders/carts/add-item/',
                    {'product_id': self.prod2.id, 'quantity': 2, 'is_prebooking': False},
                    format='json',
                )
            res = self.client.post(
                '/api/orders/orders/',
                {'delivery_address': '42 Market Road, Pune', 'payment_method': 'cod'},
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        # Farmer 1 sees all 12 orders with page_size=100 (and only their own items)
        self.client.force_authenticate(user=self.farmer1)
        res_f1 = self.client.get('/api/orders/orders/?page_size=100')
        self.assertEqual(res_f1.status_code, status.HTTP_200_OK)
        self.assertEqual(res_f1.data['count'], 12)
        self.assertEqual(len(res_f1.data['results']), 12)
        for ord_row in res_f1.data['results']:
            self.assertTrue(all(it['farmer'] == self.farmer1.id for it in ord_row['items']))

        # Farmer 2 sees only the 1 order containing prod2 with farmer-scoped total (2 * 20 = 40.00)
        self.client.force_authenticate(user=self.farmer2)
        res_f2 = self.client.get('/api/orders/orders/?page_size=100')
        self.assertEqual(res_f2.status_code, status.HTTP_200_OK)
        self.assertEqual(res_f2.data['count'], 1)
        self.assertEqual(len(res_f2.data['results'][0]['items']), 1)
        self.assertEqual(res_f2.data['results'][0]['total_amount'], '40.00')

    def test_product_search_finds_products_by_farmer_full_name(self):
        res = self.client.get('/api/products/products/?search=FarmerOne')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        names = [p['name'] for p in res.data['results']]
        self.assertIn('Vis Onion', names)
        self.assertNotIn('Vis Potato', names)



