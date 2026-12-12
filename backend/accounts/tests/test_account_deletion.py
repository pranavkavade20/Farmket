from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import AdminAuditLog, BuyerProfile, FarmerProfile
from accounts.services.auth_service import get_tokens_for_user
from accounts.services.governance_service import GovernanceConflictError, GovernanceService
from crops.models import CropGrowth, CropReservation
from notifications.models import PushDeviceToken
from orders.models import Invoice, Order, OrderItem, PaymentTransaction, Refund
from posts.models import Post
from products.models import Category, Product

User = get_user_model()


class SelfServiceAccountDeletionTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name='Vegetables', slug='vegetables')
        self.farmer = User.objects.create_user(
            username='del_farmer',
            email='delfarmer@example.com',
            password='Password123!',
            first_name='Ramesh',
            last_name='Patil',
            user_type='farmer',
            gender='male',
            phone_number='+919876543210',
            address='Nashik Road',
            is_verified=True,
        )
        self.farmer_profile = FarmerProfile.objects.create(
            user=self.farmer,
            farm_name='Patil Organic Farm',
            farm_size=Decimal('5.00'),
            location='Nashik, Maharashtra',
            latitude=Decimal('19.997500'),
            longitude=Decimal('73.789800'),
            organic_certified=True,
            description='Fresh heirloom produce',
        )
        self.product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Organic Tomatoes',
            description='Red vine tomatoes',
            price=Decimal('40.00'),
            unit='kg',
            stock_quantity=20,
            is_available=True,
        )
        self.buyer = User.objects.create_user(
            username='del_buyer',
            email='delbuyer@example.com',
            password='Password123!',
            first_name='Sneha',
            last_name='Kulkarni',
            user_type='buyer',
            gender='female',
            phone_number='+919812345678',
            address='Pune Camp',
            is_verified=True,
        )
        self.buyer_profile = BuyerProfile.objects.create(
            user=self.buyer,
            company_name='Kulkarni Kitchen',
            delivery_address='42 MG Road, Pune',
            preferences='Organic tomatoes',
        )
        self.admin = User.objects.create_user(
            username='del_admin',
            email='deladmin@example.com',
            password='Password123!',
            first_name='Admin',
            last_name='User',
            user_type='admin',
            gender='others',
            is_staff=True,
        )

    def _auth_headers(self, user):
        tokens = get_tokens_for_user(user)
        return {'HTTP_AUTHORIZATION': f"Bearer {tokens['access']}"}, tokens

    def test_unauthenticated_cannot_delete_account(self):
        res = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'DELETE'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_admin_cannot_self_delete_via_self_service(self):
        headers, _ = self._auth_headers(self.admin)
        audit_before = AdminAuditLog.objects.count()
        res = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'DELETE'},
            format='json',
            **headers,
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_active)
        self.assertIsNone(self.admin.deleted_at)
        self.assertEqual(AdminAuditLog.objects.count(), audit_before)

    def test_invalid_password_and_confirmation_are_rejected(self):
        headers, _ = self._auth_headers(self.buyer)
        audit_before = AdminAuditLog.objects.count()

        bad_confirm = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'delete'},
            format='json',
            **headers,
        )
        self.assertEqual(bad_confirm.status_code, status.HTTP_400_BAD_REQUEST)

        bad_pwd = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'WrongPassword!', 'confirmation': 'DELETE'},
            format='json',
            **headers,
        )
        self.assertEqual(bad_pwd.status_code, status.HTTP_400_BAD_REQUEST)

        self.buyer.refresh_from_db()
        self.assertTrue(self.buyer.is_active)
        self.assertEqual(self.buyer.email, 'delbuyer@example.com')
        self.assertEqual(AdminAuditLog.objects.count(), audit_before)

    def test_buyer_blocked_with_active_order_or_unsettled_cod_or_pending_refund_or_reservation(self):
        headers, _ = self._auth_headers(self.buyer)

        # Active processing order blocks deletion
        order = Order.objects.create(
            buyer=self.buyer,
            status='processing',
            payment_method='cod',
            payment_status='cod_pending',
            total_amount=Decimal('80.00'),
            delivery_address='Pune',
        )
        OrderItem.objects.create(
            order=order,
            product=self.product,
            farmer=self.farmer,
            quantity=2,
            price=Decimal('40.00'),
            status='processing',
        )
        res_active = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'DELETE'},
            format='json',
            **headers,
        )
        self.assertEqual(res_active.status_code, status.HTTP_409_CONFLICT)

        # Delivered but unsettled COD also blocks deletion
        order.status = 'delivered'
        order.save(update_fields=['status'])
        res_cod = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'DELETE'},
            format='json',
            **headers,
        )
        self.assertEqual(res_cod.status_code, status.HTTP_409_CONFLICT)

        # Even if settled, a pending/failed refund blocks deletion
        order.payment_status = 'paid'
        order.save(update_fields=['payment_status'])
        tx = PaymentTransaction.objects.create(
            order=order,
            buyer=self.buyer,
            provider='sandbox',
            payment_method='online',
            provider_order_id='sbx_ord_del_1',
            provider_payment_id='sbx_pay_del_1',
            amount=Decimal('80.00'),
            status='paid',
            idempotency_key='idem_del_1',
        )
        refund = Refund.objects.create(
            order=order,
            payment_transaction=tx,
            amount=Decimal('20.00'),
            status='failed',
            idempotency_key='rfnd_del_1',
        )
        res_rfnd = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'DELETE'},
            format='json',
            **headers,
        )
        self.assertEqual(res_rfnd.status_code, status.HTTP_409_CONFLICT)

        # Clean refund, add active crop reservation
        refund.status = 'processed'
        refund.save(update_fields=['status'])
        growth = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.product,
            stage='GROWING',
            sowing_date=timezone.localdate(),
            expected_harvest_date=timezone.localdate(),
            expected_quantity=Decimal('50.00'),
            available_quantity=Decimal('50.00'),
        )
        CropReservation.objects.create(
            buyer=self.buyer,
            crop_growth=growth,
            quantity_reserved=Decimal('5.00'),
            reservation_status='CONFIRMED',
        )
        res_crop = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'DELETE'},
            format='json',
            **headers,
        )
        self.assertEqual(res_crop.status_code, status.HTTP_409_CONFLICT)

    def test_farmer_blocked_with_active_or_uncollected_cod_order_item(self):
        headers, _ = self._auth_headers(self.farmer)
        order = Order.objects.create(
            buyer=self.buyer,
            status='delivered',
            payment_method='cod',
            payment_status='cod_pending',
            total_amount=Decimal('40.00'),
            delivery_address='Pune',
        )
        OrderItem.objects.create(
            order=order,
            product=self.product,
            farmer=self.farmer,
            quantity=1,
            price=Decimal('40.00'),
            status='delivered',
            cod_collected=False,
        )
        res = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'DELETE'},
            format='json',
            **headers,
        )
        self.assertEqual(res.status_code, status.HTTP_409_CONFLICT)

    def test_buyer_self_delete_anonymizes_pii_preserves_financial_history_and_revokes_sessions(self):
        order = Order.objects.create(
            buyer=self.buyer,
            status='delivered',
            payment_method='online',
            payment_status='paid',
            total_amount=Decimal('120.00'),
            delivery_address='42 MG Road, Pune',
            paid_at=timezone.now(),
        )
        OrderItem.objects.create(
            order=order,
            product=self.product,
            farmer=self.farmer,
            quantity=3,
            price=Decimal('40.00'),
            status='delivered',
        )
        tx = PaymentTransaction.objects.create(
            order=order,
            buyer=self.buyer,
            provider='sandbox',
            payment_method='online',
            provider_order_id='sbx_ord_keep_1',
            provider_payment_id='sbx_pay_keep_1',
            amount=Decimal('120.00'),
            status='paid',
            idempotency_key='idem_keep_1',
        )
        invoice = Invoice.objects.create(
            order=order,
            buyer=self.buyer,
            subtotal=Decimal('120.00'),
            total_amount=Decimal('120.00'),
            payment_method_snapshot='online',
            payment_status_snapshot='paid',
        )
        push_token = PushDeviceToken.objects.create(
            user=self.buyer,
            token='ExponentPushToken[buyer-delete-test]',
            platform='android',
            is_active=True,
        )
        from accounts.models import SavedFarmer
        from notifications.models import UserNotificationPreference
        from products.models import SavedProduct

        SavedProduct.objects.create(buyer=self.buyer, product=self.product)
        SavedFarmer.objects.create(buyer=self.buyer, farmer_profile=self.farmer_profile)
        UserNotificationPreference.objects.create(user=self.buyer, followed_farm_updates=False)
        self.buyer.preferred_language = 'mr'
        self.buyer.save(update_fields=['preferred_language'])

        headers, tokens = self._auth_headers(self.buyer)
        old_token_version = self.buyer.token_version

        with self.captureOnCommitCallbacks(execute=True), patch(
            'services.notification_service.NotificationService.broadcast_force_disconnect'
        ) as mock_ws_disconnect:
            res = self.client.post(
                '/api/accounts/delete-account/',
                {
                    'password': 'Password123!',
                    'confirmation': 'DELETE',
                    'reason': 'Switching platforms',
                },
                format='json',
                **headers,
            )

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        mock_ws_disconnect.assert_called_once_with(
            self.buyer.id,
            reason='account_suspended',
            include_chat=True,
        )

        self.buyer.refresh_from_db()
        self.buyer_profile.refresh_from_db()
        push_token.refresh_from_db()

        self.assertFalse(self.buyer.is_active)
        self.assertIsNotNone(self.buyer.deleted_at)
        self.assertFalse(self.buyer.is_verified)
        self.assertEqual(self.buyer.first_name, 'Deleted')
        self.assertEqual(self.buyer.last_name, 'User')
        self.assertEqual(self.buyer.phone_number, '')
        self.assertEqual(self.buyer.address, '')
        self.assertTrue(self.buyer.email.endswith('@deleted.farmket.local'))
        self.assertNotIn('delbuyer@example.com', self.buyer.email)
        self.assertEqual(self.buyer.token_version, old_token_version + 1)
        self.assertFalse(self.buyer.has_usable_password())

        self.assertEqual(self.buyer_profile.company_name, '')
        self.assertEqual(self.buyer_profile.delivery_address, '')
        self.assertFalse(push_token.is_active)
        self.assertEqual(self.buyer.preferred_language, 'en')
        self.assertFalse(SavedProduct.objects.filter(buyer=self.buyer).exists())
        self.assertFalse(SavedFarmer.objects.filter(buyer=self.buyer).exists())
        self.assertFalse(UserNotificationPreference.objects.filter(user=self.buyer).exists())

        # Session & refresh token are revoked
        me_res = self.client.get('/api/accounts/me/', **headers)
        self.assertEqual(me_res.status_code, status.HTTP_401_UNAUTHORIZED)
        refresh_res = self.client.post(
            '/api/accounts/login/refresh/',
            {'refresh': tokens['refresh']},
            format='json',
        )
        self.assertEqual(refresh_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Repeated service call rejects idempotently
        with self.assertRaises(GovernanceConflictError):
            GovernanceService.self_delete_account(
                actor=self.buyer,
                password='Password123!',
                confirmation='DELETE',
            )

        # Financial records preserved
        self.assertTrue(Order.objects.filter(pk=order.pk, buyer_id=self.buyer.id).exists())
        self.assertTrue(PaymentTransaction.objects.filter(pk=tx.pk, buyer_id=self.buyer.id).exists())
        self.assertTrue(Invoice.objects.filter(pk=invoice.pk, buyer_id=self.buyer.id).exists())

        # Audit log recorded safely without exposing PII
        audit = AdminAuditLog.objects.get(pk=res.data['audit_log_id'])
        self.assertEqual(audit.action, 'user.self_deleted')
        self.assertIsNone(audit.actor)
        self.assertEqual(audit.actor_email, '')
        self.assertEqual(audit.target_id, self.buyer.id)
        self.assertEqual(audit.reason, 'Switching platforms')
        self.assertNotIn('delbuyer@example.com', str(audit.metadata))

    def test_farmer_self_delete_anonymizes_storefront_and_deactivates_products(self):
        post = Post.objects.create(
            farmer=self.farmer,
            title='Harvest Update',
            description='Fresh tomatoes available',
            status='active',
        )
        headers, _ = self._auth_headers(self.farmer)
        res = self.client.post(
            '/api/accounts/delete-account/',
            {'password': 'Password123!', 'confirmation': 'DELETE'},
            format='json',
            **headers,
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        self.farmer.refresh_from_db()
        self.farmer_profile.refresh_from_db()
        self.product.refresh_from_db()
        post.refresh_from_db()

        self.assertFalse(self.farmer.is_active)
        self.assertIsNotNone(self.farmer.deleted_at)
        self.assertEqual(self.farmer_profile.farm_name, f'Closed Farm #{self.farmer.id}')
        self.assertEqual(self.farmer_profile.location, 'Unavailable')
        self.assertIsNone(self.farmer_profile.latitude)
        self.assertIsNone(self.farmer_profile.longitude)
        self.assertFalse(self.farmer_profile.organic_certified)
        self.assertFalse(self.product.is_available)
        self.assertEqual(post.status, 'archived')
