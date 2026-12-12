from decimal import Decimal
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from orders.models import Order, OrderItem, PaymentTransaction, Refund
from products.models import Category, Product

User = get_user_model()


class AdminUserAnalyticsAPITests(TestCase):
    """Tests for GET /api/analytics/admin/users/ and admin analytics endpoints."""

    def setUp(self):
        self.client = APIClient()
        self.url = '/api/analytics/admin/users/'

        self.admin_user = User.objects.create_user(
            username='analytics_admin',
            email='admin@analytics.test',
            password='AdminPassword123!',
            first_name='Admin',
            last_name='User',
            user_type='admin',
            gender='others',
        )
        self.farmer_user = User.objects.create_user(
            username='analytics_farmer',
            email='farmer@analytics.test',
            password='FarmerPassword123!',
            first_name='Farm',
            last_name='Owner',
            user_type='farmer',
            gender='male',
        )
        self.buyer_user = User.objects.create_user(
            username='analytics_buyer',
            email='buyer@analytics.test',
            password='BuyerPassword123!',
            first_name='Buyer',
            last_name='Person',
            user_type='buyer',
            gender='female',
        )

    def test_requires_authentication(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_denies_non_admin_users(self):
        for user in (self.farmer_user, self.buyer_user):
            self.client.force_authenticate(user=user)
            response = self.client.get(self.url)
            self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_user_analytics_empty_non_admin_cohorts(self):
        # Remove farmer/buyer to verify clean zero-state and ensure admin isn't added to user_growth
        User.objects.filter(user_type__in=('farmer', 'buyer')).delete()
        now = timezone.now()
        User.objects.filter(pk=self.admin_user.pk).update(last_login=now - timedelta(days=1))

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data,
            {
                'user_growth': [],
                'total_farmers': 0,
                'total_buyers': 0,
                'new_farmers_month': 0,
                'new_buyers_month': 0,
                'active_users': 1,
            },
        )

    def test_admin_user_analytics_returns_accurate_cohorts_and_counts(self):
        now = timezone.now()
        current_month_dt = now.replace(day=1, hour=12, minute=0, second=0, microsecond=0)
        earlier_month_dt = (current_month_dt - timedelta(days=35)).replace(day=15)
        outside_window_dt = now - timedelta(days=220)

        # Put base farmer/buyer in current month, active in last 7 days
        User.objects.filter(pk=self.farmer_user.pk).update(
            created_at=current_month_dt,
            last_login=now - timedelta(days=2),
        )
        User.objects.filter(pk=self.buyer_user.pk).update(
            created_at=current_month_dt,
            last_login=now - timedelta(days=10),
        )
        User.objects.filter(pk=self.admin_user.pk).update(
            created_at=earlier_month_dt,
            last_login=now - timedelta(days=1),
        )

        # Earlier-month farmer (within 180 days, older than 30 days)
        older_farmer = User.objects.create_user(
            username='older_farmer',
            email='older_farmer@analytics.test',
            password='Password123!',
            first_name='Older',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        User.objects.filter(pk=older_farmer.pk).update(
            created_at=earlier_month_dt,
            last_login=now - timedelta(days=3),
        )

        # Outside 180-day window buyer (included in total_buyers, excluded from user_growth and 30d)
        legacy_buyer = User.objects.create_user(
            username='legacy_buyer',
            email='legacy_buyer@analytics.test',
            password='Password123!',
            first_name='Legacy',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        User.objects.filter(pk=legacy_buyer.pk).update(
            created_at=outside_window_dt,
            last_login=None,
        )

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        payload = response.data
        self.assertEqual(payload['total_farmers'], 2)
        self.assertEqual(payload['total_buyers'], 2)
        self.assertEqual(payload['new_farmers_month'], 1)
        self.assertEqual(payload['new_buyers_month'], 1)
        # admin_user (1d ago), farmer_user (2d ago), older_farmer (3d ago)
        self.assertEqual(payload['active_users'], 3)

        expected_growth = [
            {
                'month': earlier_month_dt.strftime('%b %Y'),
                'farmer': 1,
                'buyer': 0,
            },
            {
                'month': current_month_dt.strftime('%b %Y'),
                'farmer': 1,
                'buyer': 1,
            },
        ]
        self.assertEqual(payload['user_growth'], expected_growth)
        for row in payload['user_growth']:
            self.assertEqual(set(row.keys()), {'month', 'farmer', 'buyer'})

    @patch('analytics.views.DashboardAnalyticsService.get_user_analytics', side_effect=RuntimeError('DB failure'))
    def test_admin_user_analytics_handles_unexpected_service_error(self, _mock_service):
        self.client.force_authenticate(user=self.admin_user)
        with self.assertLogs('analytics.views', level='ERROR'):
            response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_500_INTERNAL_SERVER_ERROR)
        self.assertIn('detail', response.data)

    def test_other_admin_analytics_endpoints_return_200(self):
        self.client.force_authenticate(user=self.admin_user)
        for endpoint in (
            '/api/analytics/admin/executive/',
            '/api/analytics/admin/marketplace/',
            '/api/analytics/admin/crops/',
            '/api/analytics/admin/export/?type=users',
        ):
            response = self.client.get(endpoint)
            self.assertEqual(response.status_code, status.HTTP_200_OK, msg=f'Failed on {endpoint}')

    def test_jwt_login_updates_last_login_for_active_users_count(self):
        # Initially no users have logged in
        self.client.force_authenticate(user=self.admin_user)
        res_before = self.client.get(self.url)
        self.assertEqual(res_before.status_code, status.HTTP_200_OK)
        self.assertEqual(res_before.data['active_users'], 0)

        # Rejected Mobile admin login must NOT mark last_login
        self.client.force_authenticate(user=None)
        res_blocked = self.client.post(
            '/api/accounts/login/',
            {'email': self.admin_user.email, 'password': 'AdminPassword123!'},
            HTTP_X_CLIENT_PLATFORM='mobile',
        )
        self.assertEqual(res_blocked.status_code, status.HTTP_403_FORBIDDEN)
        self.admin_user.refresh_from_db()
        self.assertIsNone(self.admin_user.last_login)

        # Valid farmer JWT login updates last_login and increments active_users
        res_login = self.client.post(
            '/api/accounts/login/',
            {'email': self.farmer_user.email, 'password': 'FarmerPassword123!'},
        )
        self.assertEqual(res_login.status_code, status.HTTP_200_OK)
        self.farmer_user.refresh_from_db()
        self.assertIsNotNone(self.farmer_user.last_login)

        self.client.force_authenticate(user=self.admin_user)
        res_after = self.client.get(self.url)
        self.assertEqual(res_after.data['active_users'], 1)

        res_exec = self.client.get('/api/analytics/admin/executive/')
        self.assertEqual(res_exec.status_code, status.HTTP_200_OK)
        self.assertEqual(res_exec.data['kpis']['active_users'], 1)


class FarmerAnalyticsAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = '/api/analytics/farmer/'
        self.farmer = User.objects.create_user(
            username='fa_farmer',
            email='fa_farmer@analytics.test',
            password='Password123!',
            first_name='Farm',
            last_name='Grower',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='fa_buyer',
            email='fa_buyer@analytics.test',
            password='Password123!',
            first_name='Buy',
            last_name='Er',
            user_type='buyer',
            gender='female',
        )
        self.category = Category.objects.create(name='Produce', slug='produce')
        self.product_a = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Carrots',
            description='Fresh carrots',
            price=Decimal('40.00'),
            stock_quantity=100,
        )
        self.product_b = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Mangoes',
            description='Sweet mangoes',
            price=Decimal('100.00'),
            stock_quantity=100,
        )

    def test_farmer_monthly_revenue_multiplies_price_by_quantity(self):
        order_delivered = Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            payment_status='paid',
            total_amount=Decimal('400.00'),
            delivery_address='12 Market St',
            status='delivered',
        )
        OrderItem.objects.create(
            order=order_delivered,
            product=self.product_a,
            farmer=self.farmer,
            quantity=5,
            price=Decimal('40.00'),
            status='delivered',
            cod_collected=True,
        )
        OrderItem.objects.create(
            order=order_delivered,
            product=self.product_b,
            farmer=self.farmer,
            quantity=2,
            price=Decimal('100.00'),
            status='delivered',
            cod_collected=True,
        )

        # Pending item must NOT count toward delivered revenue
        order_pending = Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            total_amount=Decimal('200.00'),
            delivery_address='12 Market St',
            status='pending',
        )
        OrderItem.objects.create(
            order=order_pending,
            product=self.product_b,
            farmer=self.farmer,
            quantity=2,
            price=Decimal('100.00'),
            status='pending',
        )

        # Non-farmer forbidden
        self.client.force_authenticate(user=self.buyer)
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.farmer)
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['kpis']['total_revenue'], 400.0)

        current_month_label = timezone.now().strftime('%b')
        current_month_entry = next(
            (m for m in res.data['revenue_trend'] if m['month'] == current_month_label),
            None,
        )
        self.assertIsNotNone(current_month_entry)
        self.assertEqual(current_month_entry['revenue'], 400.0)


class BuyerAnalyticsAPITests(TestCase):
    """Tests for GET /api/analytics/buyer/ preserving existing response contract."""

    def setUp(self):
        self.client = APIClient()
        self.url = '/api/analytics/buyer/'
        self.farmer = User.objects.create_user(
            username='ba_farmer',
            email='ba_farmer@analytics.test',
            password='Password123!',
            first_name='Farm',
            last_name='Seller',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='ba_buyer',
            email='ba_buyer@analytics.test',
            password='Password123!',
            first_name='Main',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.other_buyer = User.objects.create_user(
            username='ba_other_buyer',
            email='ba_other@analytics.test',
            password='Password123!',
            first_name='Other',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.admin = User.objects.create_user(
            username='ba_admin',
            email='ba_admin@analytics.test',
            password='Password123!',
            first_name='Site',
            last_name='Admin',
            user_type='admin',
            gender='others',
        )

    def test_requires_authentication_and_blocks_farmer(self):
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.farmer)
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_200_OK)

    def test_buyer_analytics_empty_state_contract(self):
        self.client.force_authenticate(user=self.buyer)
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(set(res.data.keys()), {'kpis', 'spend_trend'})
        self.assertEqual(
            res.data['kpis'],
            {'total_orders': 0, 'pending_orders': 0, 'total_spent': 0},
        )
        self.assertEqual(len(res.data['spend_trend']), 6)
        self.assertTrue(all(pt['spent'] == 0 for pt in res.data['spend_trend']))

    def test_buyer_analytics_scopes_orders_and_computes_spend_trend(self):
        Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            payment_status='paid',
            total_amount=Decimal('250.50'),
            delivery_address='10 Green Rd',
            status='delivered',
        )
        Order.objects.create(
            buyer=self.buyer,
            payment_method='upi',
            payment_status='paid',
            total_amount=Decimal('149.50'),
            delivery_address='10 Green Rd',
            status='delivered',
        )
        Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            total_amount=Decimal('500.00'),
            delivery_address='10 Green Rd',
            status='pending',
        )
        Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            total_amount=Decimal('300.00'),
            delivery_address='10 Green Rd',
            status='processing',
        )
        Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            total_amount=Decimal('999.00'),
            delivery_address='10 Green Rd',
            status='cancelled',
        )
        # Other buyer's order must NOT affect this buyer's metrics
        Order.objects.create(
            buyer=self.other_buyer,
            payment_method='cod',
            total_amount=Decimal('1200.00'),
            delivery_address='99 Other Ave',
            status='delivered',
        )

        self.client.force_authenticate(user=self.buyer)
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(set(res.data.keys()), {'kpis', 'spend_trend'})
        self.assertEqual(res.data['kpis']['total_orders'], 5)
        self.assertEqual(res.data['kpis']['pending_orders'], 2)
        self.assertEqual(res.data['kpis']['total_spent'], 400.0)

        current_month_label = timezone.now().strftime('%b')
        current_month_entry = next(
            (m for m in res.data['spend_trend'] if m['month'] == current_month_label),
            None,
        )
        self.assertIsNotNone(current_month_entry)
        self.assertEqual(current_month_entry['spent'], 400.0)


class FinancialAnalyticsPaymentAndRefundTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username='fin_admin',
            email='fin_admin@analytics.test',
            password='Password123!',
            first_name='Fin',
            last_name='Admin',
            user_type='admin',
            gender='others',
        )
        self.farmer = User.objects.create_user(
            username='fin_farmer',
            email='fin_farmer@analytics.test',
            password='Password123!',
            first_name='Fin',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='fin_buyer',
            email='fin_buyer@analytics.test',
            password='Password123!',
            first_name='Fin',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.cat = Category.objects.create(name='Analytics Veg', slug='analytics-veg')
        self.prod = Product.objects.create(
            farmer=self.farmer,
            category=self.cat,
            name='Onions',
            description='Red onions',
            price=Decimal('100.00'),
            stock_quantity=50,
        )

    def test_analytics_excludes_unpaid_digital_and_subtracts_refunds(self):
        # Paid delivered order (300)
        o_paid = Order.objects.create(
            buyer=self.buyer,
            payment_method='online',
            payment_status='paid',
            total_amount=Decimal('300.00'),
            refunded_amount=Decimal('0.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_paid, product=self.prod, farmer=self.farmer, quantity=3, price=Decimal('100.00'), status='delivered'
        )

        # Partially refunded delivered order (500 - 200 = 300 net)
        o_partial = Order.objects.create(
            buyer=self.buyer,
            payment_method='online',
            payment_status='partially_refunded',
            total_amount=Decimal('500.00'),
            refunded_amount=Decimal('200.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_partial, product=self.prod, farmer=self.farmer, quantity=3, price=Decimal('100.00'), status='delivered'
        )
        OrderItem.objects.create(
            order=o_partial, product=self.prod, farmer=self.farmer, quantity=2, price=Decimal('100.00'), status='cancelled'
        )

        # Unpaid digital & uncollected COD orders -> MUST NOT count as collected revenue
        o_unpaid = Order.objects.create(
            buyer=self.buyer,
            payment_method='online',
            payment_status='pending_payment',
            total_amount=Decimal('400.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_unpaid, product=self.prod, farmer=self.farmer, quantity=4, price=Decimal('100.00'), status='delivered'
        )

        o_cod_uncollected = Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            payment_status='cod_pending',
            total_amount=Decimal('250.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_cod_uncollected, product=self.prod, farmer=self.farmer, quantity=2, price=Decimal('100.00'), status='delivered', cod_collected=False
        )

        # Buyer spend = 300 + 300 = 600.0 (unpaid 400 and uncollected COD 250 excluded)
        self.client.force_authenticate(user=self.buyer)
        buyer_res = self.client.get('/api/analytics/buyer/')
        self.assertEqual(buyer_res.status_code, status.HTTP_200_OK)
        self.assertEqual(buyer_res.data['kpis']['total_spent'], 600.0)

        # Farmer verified collected revenue = 300 + 300 = 600.0
        self.client.force_authenticate(user=self.farmer)
        farmer_res = self.client.get('/api/analytics/farmer/')
        self.assertEqual(farmer_res.status_code, status.HTTP_200_OK)
        self.assertEqual(farmer_res.data['kpis']['total_revenue'], 600.0)
        self.assertEqual(farmer_res.data['kpis']['collected_revenue'], 600.0)

        # Admin executive revenue = 600.0 net, refunded_amount = 200.0
        self.client.force_authenticate(user=self.admin)
        exec_res = self.client.get('/api/analytics/admin/executive/')
        self.assertEqual(exec_res.status_code, status.HTTP_200_OK)
        self.assertEqual(exec_res.data['kpis']['total_revenue'], 600.0)
        self.assertEqual(exec_res.data['kpis']['collected_revenue'], 600.0)
        self.assertEqual(exec_res.data['kpis']['refunded_amount'], 200.0)
        self.assertGreater(exec_res.data['kpis']['gross_order_value'], 600.0)

    def test_legacy_unverified_refunded_and_cod_collection_across_buyer_farmer_admin(self):
        other_farmer = User.objects.create_user(
            username='fin_farmer_2',
            email='fin_farmer_2@analytics.test',
            password='Password123!',
            first_name='Second',
            last_name='Farmer',
            user_type='farmer',
            gender='female',
        )
        other_prod = Product.objects.create(
            farmer=other_farmer,
            category=self.cat,
            name='Potatoes',
            description='Fresh potatoes',
            price=Decimal('150.00'),
            stock_quantity=50,
        )

        # 1. Paid online delivered order -> counts (300)
        o_paid = Order.objects.create(
            buyer=self.buyer,
            payment_method='online',
            payment_status='paid',
            paid_at=timezone.now(),
            total_amount=Decimal('300.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_paid, product=self.prod, farmer=self.farmer, quantity=3, price=Decimal('100.00'), status='delivered'
        )

        # 2. Partially refunded delivered order -> net collected 300 (500 gross - 200 refunded)
        o_partial = Order.objects.create(
            buyer=self.buyer,
            payment_method='upi',
            payment_status='partially_refunded',
            paid_at=timezone.now(),
            total_amount=Decimal('500.00'),
            refunded_amount=Decimal('200.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_partial, product=self.prod, farmer=self.farmer, quantity=3, price=Decimal('100.00'), status='delivered'
        )
        cancelled_partial_item = OrderItem.objects.create(
            order=o_partial, product=self.prod, farmer=self.farmer, quantity=2, price=Decimal('100.00'), status='cancelled'
        )
        partial_txn = PaymentTransaction.objects.create(
            order=o_partial,
            buyer=self.buyer,
            provider='sandbox',
            payment_method='upi',
            provider_order_id='sbx_ord_partial',
            provider_payment_id='sbx_pay_partial',
            amount=Decimal('500.00'),
            status='paid',
            idempotency_key='idem_fin_partial',
        )
        Refund.objects.create(
            order=o_partial,
            order_item=cancelled_partial_item,
            payment_transaction=partial_txn,
            amount=Decimal('200.00'),
            reason='Item unavailable',
            status='processed',
            idempotency_key='ref_idem_fin_partial',
        )

        # 3. Fully refunded order -> MUST NOT contribute positive net revenue (0)
        o_refunded = Order.objects.create(
            buyer=self.buyer,
            payment_method='online',
            payment_status='refunded',
            total_amount=Decimal('400.00'),
            refunded_amount=Decimal('400.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        full_ref_item = OrderItem.objects.create(
            order=o_refunded, product=self.prod, farmer=self.farmer, quantity=4, price=Decimal('100.00'), status='delivered'
        )
        full_txn = PaymentTransaction.objects.create(
            order=o_refunded,
            buyer=self.buyer,
            provider='sandbox',
            payment_method='online',
            provider_order_id='sbx_ord_refunded',
            provider_payment_id='sbx_pay_refunded',
            amount=Decimal('400.00'),
            status='paid',
            idempotency_key='idem_fin_refunded',
        )
        Refund.objects.create(
            order=o_refunded,
            order_item=full_ref_item,
            payment_transaction=full_txn,
            amount=Decimal('400.00'),
            reason='Damaged in transit',
            status='processed',
            idempotency_key='ref_idem_fin_refunded',
        )

        # 4. Historical legacy_unverified online & upi orders -> MUST NOT count as collected revenue
        o_legacy_online = Order.objects.create(
            buyer=self.buyer,
            payment_method='online',
            payment_status='legacy_unverified',
            total_amount=Decimal('700.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_legacy_online, product=self.prod, farmer=self.farmer, quantity=7, price=Decimal('100.00'), status='delivered'
        )
        o_legacy_upi = Order.objects.create(
            buyer=self.buyer,
            payment_method='upi',
            payment_status='legacy_unverified',
            total_amount=Decimal('250.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_legacy_upi, product=self.prod, farmer=self.farmer, quantity=2, price=Decimal('125.00'), status='delivered'
        )

        # 5. Explicitly confirmed COD delivered order -> counts (150)
        o_cod_confirmed = Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            payment_status='paid',
            paid_at=timezone.now(),
            cod_collected_at=timezone.now(),
            cod_collected_by=self.farmer,
            total_amount=Decimal('150.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_cod_confirmed,
            product=self.prod,
            farmer=self.farmer,
            quantity=1,
            price=Decimal('150.00'),
            status='delivered',
            cod_collected=True,
            cod_collected_at=timezone.now(),
            cod_collected_by=self.farmer,
        )

        # 6. Delivered COD pending cash collection + multi-farmer partial COD collection
        o_cod_unconfirmed = Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            payment_status='cod_pending',
            total_amount=Decimal('350.00'),
            delivery_address='1 Road',
            status='delivered',
        )
        OrderItem.objects.create(
            order=o_cod_unconfirmed,
            product=self.prod,
            farmer=self.farmer,
            quantity=2,
            price=Decimal('100.00'),
            status='delivered',
            cod_collected=True,
            cod_collected_at=timezone.now(),
            cod_collected_by=self.farmer,
        )
        OrderItem.objects.create(
            order=o_cod_unconfirmed,
            product=other_prod,
            farmer=other_farmer,
            quantity=1,
            price=Decimal('150.00'),
            status='delivered',
            cod_collected=False,
        )

        # Buyer: 300 (o_paid) + 300 (o_partial net) + 150 (o_cod_confirmed) = 750.0
        # Excludes: o_refunded (0), o_legacy_online (0), o_legacy_upi (0), o_cod_unconfirmed (0)
        self.client.force_authenticate(user=self.buyer)
        buyer_res = self.client.get('/api/analytics/buyer/')
        self.assertEqual(buyer_res.status_code, status.HTTP_200_OK)
        self.assertEqual(buyer_res.data['kpis']['total_orders'], 7)
        self.assertEqual(buyer_res.data['kpis']['total_spent'], 750.0)
        current_month_label = timezone.now().strftime('%b')
        buyer_month = next(m for m in buyer_res.data['spend_trend'] if m['month'] == current_month_label)
        self.assertEqual(buyer_month['spent'], 750.0)

        buyer_stats_res = self.client.get('/api/accounts/dashboard-stats/')
        self.assertEqual(buyer_stats_res.status_code, status.HTTP_200_OK)
        self.assertEqual(buyer_stats_res.data['total_revenue'], 750.0)

        # Farmer 1: 300 (o_paid) + 300 (o_partial) + 150 (o_cod_confirmed) + 200 (o_cod_unconfirmed item confirmed) = 950.0
        # Excludes: o_refunded, o_legacy_online, o_legacy_upi
        self.client.force_authenticate(user=self.farmer)
        farmer_res = self.client.get('/api/analytics/farmer/')
        self.assertEqual(farmer_res.status_code, status.HTTP_200_OK)
        self.assertEqual(farmer_res.data['kpis']['total_revenue'], 950.0)
        self.assertEqual(farmer_res.data['kpis']['collected_revenue'], 950.0)
        self.assertEqual(farmer_res.data['kpis']['refunded_amount'], 600.0)
        # Gross across all 7 non-cancelled orders for farmer 1: 300 + 500 + 400 + 700 + 250 + 150 + 200 = 2500.0
        self.assertEqual(farmer_res.data['kpis']['gross_order_value'], 2500.0)
        farmer_month = next(m for m in farmer_res.data['revenue_trend'] if m['month'] == current_month_label)
        self.assertEqual(farmer_month['revenue'], 950.0)

        farmer_stats_res = self.client.get('/api/accounts/dashboard-stats/')
        self.assertEqual(farmer_stats_res.status_code, status.HTTP_200_OK)
        self.assertEqual(farmer_stats_res.data['total_revenue'], 950.0)

        # Farmer 2 (only has uncollected COD item): must be 0.0
        self.client.force_authenticate(user=other_farmer)
        other_farmer_res = self.client.get('/api/analytics/farmer/')
        self.assertEqual(other_farmer_res.status_code, status.HTTP_200_OK)
        self.assertEqual(other_farmer_res.data['kpis']['total_revenue'], 0.0)
        self.assertEqual(other_farmer_res.data['kpis']['gross_order_value'], 150.0)

        # Admin executive & marketplace: collected_revenue = 750.0, refunded_amount = 600.0, gross = 2650.0
        expected_gross = 300.0 + 500.0 + 400.0 + 700.0 + 250.0 + 150.0 + 350.0
        self.client.force_authenticate(user=self.admin)
        exec_res = self.client.get('/api/analytics/admin/executive/')
        self.assertEqual(exec_res.status_code, status.HTTP_200_OK)
        self.assertEqual(exec_res.data['kpis']['total_revenue'], 750.0)
        self.assertEqual(exec_res.data['kpis']['collected_revenue'], 750.0)
        self.assertEqual(exec_res.data['kpis']['refunded_amount'], 600.0)
        self.assertEqual(exec_res.data['kpis']['gross_order_value'], expected_gross)

        mkt_res = self.client.get('/api/analytics/admin/marketplace/')
        self.assertEqual(mkt_res.status_code, status.HTTP_200_OK)
        self.assertEqual(mkt_res.data['total_revenue'], 750.0)
        self.assertEqual(mkt_res.data['collected_revenue'], 750.0)
        self.assertEqual(mkt_res.data['refunded_amount'], 600.0)
        self.assertEqual(mkt_res.data['gross_order_value'], expected_gross)

        # Snapshot task covers previous IST day and obeys verified revenue policy
        from datetime import datetime, time as dt_time
        from zoneinfo import ZoneInfo
        from analytics.models import AnalyticsSnapshot
        from analytics.tasks import generate_daily_snapshot

        ist_tz = ZoneInfo('Asia/Kolkata')
        ist_today = timezone.localdate(timezone=ist_tz)
        yesterday_ist_dt = datetime.combine(ist_today - timedelta(days=1), dt_time(14, 0), tzinfo=ist_tz)
        Order.objects.all().update(created_at=yesterday_ist_dt)

        generate_daily_snapshot.delay()
        snap = AnalyticsSnapshot.objects.order_by('-date').first()
        self.assertIsNotNone(snap)
        self.assertEqual(snap.date, ist_today - timedelta(days=1))
        self.assertEqual(float(snap.total_revenue), 750.0)


class DailySnapshotTaskTests(TestCase):
    def test_daily_snapshot_ist_midnight_window_and_idempotency(self):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        from analytics.models import AnalyticsSnapshot
        from analytics.tasks import generate_daily_snapshot

        ist_tz = ZoneInfo('Asia/Kolkata')
        buyer = User.objects.create_user(
            username='snap_buyer',
            email='snap_buyer@analytics.test',
            password='Password123!',
            first_name='Snap',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        # Simulated Beat fire at 2026-12-11 00:05 IST (still 2026-12-10 18:35 UTC)
        dec_10_late_ist = datetime(2026, 12, 10, 23, 55, tzinfo=ist_tz)
        dec_11_early_ist = datetime(2026, 12, 11, 0, 2, tzinfo=ist_tz)

        o_prev = Order.objects.create(
            buyer=buyer,
            payment_method='online',
            payment_status='paid',
            total_amount=Decimal('250.00'),
            delivery_address='1 IST Rd',
            status='delivered',
        )
        o_curr = Order.objects.create(
            buyer=buyer,
            payment_method='online',
            payment_status='paid',
            total_amount=Decimal('900.00'),
            delivery_address='1 IST Rd',
            status='delivered',
        )
        Order.objects.filter(pk=o_prev.pk).update(created_at=dec_10_late_ist)
        Order.objects.filter(pk=o_curr.pk).update(created_at=dec_11_early_ist)

        from datetime import date as dt_date
        with patch('analytics.tasks.timezone.localdate', return_value=dt_date(2026, 12, 11)):
            msg1 = generate_daily_snapshot.delay().get()
            msg2 = generate_daily_snapshot.delay().get()

        self.assertEqual(AnalyticsSnapshot.objects.filter(date=dt_date(2026, 12, 10)).count(), 1)
        snap = AnalyticsSnapshot.objects.get(date=dt_date(2026, 12, 10))
        self.assertEqual(float(snap.total_revenue), 250.0)
        self.assertEqual(snap.total_orders, 1)
        self.assertIn('Created snapshot', msg1)
        self.assertIn('already exists', msg2)


class BusinessInsightEngineTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username='bi_admin',
            email='bi_admin@analytics.test',
            password='Password123!',
            user_type='admin',
            is_staff=True,
        )
        self.farmer = User.objects.create_user(
            username='bi_farmer',
            email='bi_farmer@analytics.test',
            password='Password123!',
            user_type='farmer',
        )
        self.buyer = User.objects.create_user(
            username='bi_buyer',
            email='bi_buyer@analytics.test',
            password='Password123!',
            user_type='buyer',
        )

    def test_insights_endpoints_enforce_admin_rbac(self):
        for caller, expected in (
            (None, status.HTTP_401_UNAUTHORIZED),
            (self.buyer, status.HTTP_403_FORBIDDEN),
            (self.farmer, status.HTTP_403_FORBIDDEN),
        ):
            self.client.force_authenticate(user=caller)
            self.assertEqual(self.client.get('/api/analytics/admin/insights/').status_code, expected)
            self.assertEqual(self.client.post('/api/analytics/admin/insights/generate/').status_code, expected)

    def test_empty_dataset_generates_no_fabricated_revenue_or_demand_insights(self):
        from datetime import date as dt_date
        from analytics.models import BusinessInsight
        from analytics.services import BusinessInsightService

        # Exclude our test users' creation timestamp by running for a prior date with zero data
        insights = BusinessInsightService.generate_for_date(dt_date(2020, 1, 15))
        self.assertEqual(insights, [])
        self.assertEqual(BusinessInsight.objects.filter(snapshot_date=dt_date(2020, 1, 15)).count(), 0)

    def test_insights_respect_verified_revenue_refunds_ist_boundaries_and_idempotency(self):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        from accounts.models import AdminAuditLog, FarmerProfile
        from analytics.models import BusinessInsight
        from analytics.services import BusinessInsightService
        from crops.models import CropGrowth, Waitlist

        ist_tz = ZoneInfo('Asia/Kolkata')
        target_day = timezone.localdate(timezone=ist_tz)
        in_curr_window = datetime.combine(target_day, datetime.min.time(), tzinfo=ist_tz) + timedelta(hours=10)
        in_prev_window = in_curr_window - timedelta(days=9)
        future_window = in_curr_window + timedelta(days=2)

        FarmerProfile.objects.create(
            user=self.farmer,
            farm_name='Insight Acres',
            farm_size=Decimal('5.00'),
            location='Nashik',
            verification_status='pending',
        )
        cat = Category.objects.create(name='Organic Millets', slug='organic-millets-bi')
        prod_instock = Product.objects.create(
            farmer=self.farmer, category=cat, name='Foxtail Millet', description='Fresh', price=Decimal('100.00'), stock_quantity=20
        )
        prod_oos = Product.objects.create(
            farmer=self.farmer, category=cat, name='Kodo Millet', description='OOS', price=Decimal('120.00'), stock_quantity=0, is_available=True
        )
        crop = CropGrowth.objects.create(
            farmer=self.farmer,
            product=prod_oos,
            sowing_date=target_day - timedelta(days=20),
            expected_harvest_date=target_day + timedelta(days=10),
            expected_quantity=Decimal('50.00'),
            available_quantity=Decimal('0.00'),
            stage='GROWING',
        )
        Waitlist.objects.create(crop_growth=crop, buyer=self.buyer, quantity=Decimal('12.00'), notified=False)

        # Prior window verified order: INR 200
        o_prev = Order.objects.create(
            buyer=self.buyer, payment_method='online', payment_status='paid', paid_at=in_prev_window,
            total_amount=Decimal('200.00'), delivery_address='Pune', status='delivered',
        )
        OrderItem.objects.create(order=o_prev, product=prod_instock, farmer=self.farmer, quantity=2, price=Decimal('100.00'), status='delivered')

        # Current window: partially refunded net INR 300 (500 - 200)
        o_curr = Order.objects.create(
            buyer=self.buyer, payment_method='upi', payment_status='partially_refunded', paid_at=in_curr_window,
            total_amount=Decimal('500.00'), refunded_amount=Decimal('200.00'), delivery_address='Pune', status='delivered',
        )
        it_curr = OrderItem.objects.create(order=o_curr, product=prod_instock, farmer=self.farmer, quantity=3, price=Decimal('100.00'), status='delivered')
        it_fail = OrderItem.objects.create(order=o_curr, product=prod_instock, farmer=self.farmer, quantity=2, price=Decimal('100.00'), status='cancelled')
        txn_curr = PaymentTransaction.objects.create(
            order=o_curr, buyer=self.buyer, provider='sandbox', payment_method='upi',
            provider_order_id='bi_ord_1', provider_payment_id='bi_pay_1', amount=Decimal('500.00'), status='paid', idempotency_key='bi_idem_1',
        )
        Refund.objects.create(
            order=o_curr, order_item=it_curr, payment_transaction=txn_curr,
            amount=Decimal('200.00'), reason='Partial refund', status='processed', idempotency_key='bi_ref_ok',
        )
        failed_ref = Refund.objects.create(
            order=o_curr, order_item=it_fail, payment_transaction=txn_curr,
            amount=Decimal('50.00'), reason='Retry needed', status='failed', idempotency_key='bi_ref_fail',
        )

        # Excluded: legacy_unverified, full refunded, uncollected delivered COD, and future-dated order
        o_legacy = Order.objects.create(
            buyer=self.buyer, payment_method='online', payment_status='legacy_unverified',
            total_amount=Decimal('999.00'), delivery_address='Pune', status='delivered',
        )
        o_ref = Order.objects.create(
            buyer=self.buyer, payment_method='online', payment_status='refunded',
            total_amount=Decimal('400.00'), refunded_amount=Decimal('400.00'), delivery_address='Pune', status='delivered',
        )
        o_cod_pend = Order.objects.create(
            buyer=self.buyer, payment_method='cod', payment_status='cod_pending',
            total_amount=Decimal('150.00'), delivery_address='Pune', status='delivered',
        )
        OrderItem.objects.create(order=o_cod_pend, product=prod_instock, farmer=self.farmer, quantity=1, price=Decimal('150.00'), status='delivered', cod_collected=False)
        o_future = Order.objects.create(
            buyer=self.buyer, payment_method='online', payment_status='paid',
            total_amount=Decimal('777.00'), delivery_address='Pune', status='delivered',
        )

        Order.objects.filter(pk=o_prev.pk).update(created_at=in_prev_window)
        for oid in (o_curr.pk, o_legacy.pk, o_ref.pk, o_cod_pend.pk):
            Order.objects.filter(pk=oid).update(created_at=in_curr_window)
        Order.objects.filter(pk=o_future.pk).update(created_at=future_window)
        Refund.objects.all().update(created_at=in_curr_window)

        self.client.force_authenticate(user=self.admin)
        res1 = self.client.post('/api/analytics/admin/insights/generate/')
        res2 = self.client.post('/api/analytics/admin/insights/generate/')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertEqual(res2.status_code, status.HTTP_200_OK)

        # No duplicate same-day keys created on repeat run
        day_insights = BusinessInsight.objects.filter(snapshot_date=target_day)
        keys = list(day_insights.values_list('insight_key', flat=True))
        self.assertEqual(len(keys), len(set(keys)))

        by_key = {row.insight_key: row for row in day_insights}
        self.assertEqual(by_key['revenue_velocity_7d'].metadata['current_7d_revenue'], 300.0)
        self.assertEqual(by_key['revenue_velocity_7d'].metadata['previous_7d_revenue'], 200.0)
        self.assertTrue(by_key['revenue_velocity_7d'].is_actionable)  # processed refund > 15% of net rev
        self.assertEqual(by_key['operations_failed_refunds'].metadata['failed_refund_count'], 1)
        self.assertEqual(by_key['operations_uncollected_cod'].metadata['uncollected_cod_orders'], 1)
        self.assertEqual(by_key['operations_pending_farmer_verification'].metadata['pending_farmer_profiles'], 1)
        self.assertEqual(by_key['supply_out_of_stock_listings'].metadata['out_of_stock_products'], 1)
        self.assertEqual(by_key['supply_waitlist_demand'].metadata['waitlist_entries'], 1)
        self.assertEqual(by_key['demand_top_category_30d'].metadata['category_name'], 'Organic Millets')
        self.assertEqual(by_key['user_growth_weekly'].metadata['new_farmers_7d'], 1)
        self.assertTrue(AdminAuditLog.objects.filter(action='analytics.generate_insights').exists())

        # Resolve failed refund and regenerate -> stale failed refund alert removed cleanly
        Refund.objects.filter(pk=failed_ref.pk).update(status='processed')
        BusinessInsightService.generate_for_date(target_day)
        self.assertFalse(
            BusinessInsight.objects.filter(snapshot_date=target_day, insight_key='operations_failed_refunds').exists()
        )

        # Filtered list endpoint works cleanly
        res_actionable = self.client.get('/api/analytics/admin/insights/?is_actionable=true')
        self.assertEqual(res_actionable.status_code, status.HTTP_200_OK)
        self.assertTrue(all(item['is_actionable'] for item in res_actionable.data['results']))


class DemandForecastingTests(TestCase):
    """P7-FCT-01 tests: Farmer demand signals privacy/scoping & Admin supply-gap overview."""

    def setUp(self):
        self.client = APIClient()
        self.cat_veg = Category.objects.create(name='Demand Greens', slug='demand-greens', is_active=True)
        self.farmer1 = User.objects.create_user(
            username='fct_farmer1', email='fct_f1@test.com', password='Password123!', user_type='farmer'
        )
        self.farmer2 = User.objects.create_user(
            username='fct_farmer2', email='fct_f2@test.com', password='Password123!', user_type='farmer'
        )
        self.buyer = User.objects.create_user(
            username='fct_buyer1', email='fct_b1@test.com', password='Password123!', user_type='buyer'
        )
        self.admin = User.objects.create_user(
            username='fct_admin1', email='fct_a1@test.com', password='Password123!', user_type='admin'
        )

        self.prod1 = Product.objects.create(
            farmer=self.farmer1,
            category=self.cat_veg,
            name='Spinach Bundle',
            description='Fresh spinach.',
            price=Decimal('40.00'),
            stock_quantity=3,
            low_stock_threshold=5,
            is_available=True,
        )
        self.prod2 = Product.objects.create(
            farmer=self.farmer2,
            category=self.cat_veg,
            name='Other Farmer Spinach',
            description='Other farm produce.',
            price=Decimal('45.00'),
            stock_quantity=20,
            is_available=True,
        )

        from crops.models import CropGrowth, Waitlist

        self.crop1 = CropGrowth.objects.create(
            farmer=self.farmer1,
            product=self.prod1,
            sowing_date=timezone.localdate() - timedelta(days=20),
            expected_harvest_date=timezone.localdate() + timedelta(days=5),
            expected_quantity=Decimal('25.00'),
            available_quantity=Decimal('0.00'),
        )
        Waitlist.objects.create(buyer=self.buyer, crop_growth=self.crop1, quantity=Decimal('12.00'))

        # Recent non-cancelled order for farmer1 (plus cancelled one that must be excluded)
        o_ok = Order.objects.create(
            buyer=self.buyer, payment_method='cod', payment_status='cod_pending',
            total_amount=Decimal('240.00'), delivery_address='Pune', status='confirmed',
        )
        OrderItem.objects.create(order=o_ok, product=self.prod1, farmer=self.farmer1, quantity=6, price=Decimal('40.00'))
        o_cancel = Order.objects.create(
            buyer=self.buyer, payment_method='cod', payment_status='cancelled',
            total_amount=Decimal('400.00'), delivery_address='Pune', status='cancelled',
        )
        OrderItem.objects.create(
            order=o_cancel, product=self.prod1, farmer=self.farmer1, quantity=10, price=Decimal('40.00'), status='cancelled'
        )

    def test_farmer_demand_signals_rbac_isolation_and_waitlist(self):
        # Buyer cannot access farmer demand signals
        self.client.force_authenticate(user=self.buyer)
        self.assertEqual(self.client.get('/api/analytics/farmer/demand-signals/').status_code, status.HTTP_403_FORBIDDEN)

        # Farmer1 sees only own product restock signal + own waitlist queue, never buyer email or farmer2 product
        self.client.force_authenticate(user=self.farmer1)
        res = self.client.get('/api/analytics/farmer/demand-signals/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['summary']['units_ordered_30d'], 6)
        self.assertEqual(res.data['summary']['active_waitlist_buyers'], 1)
        self.assertEqual(res.data['summary']['active_waitlist_quantity'], 12.0)
        restock_names = [r['product_name'] for r in res.data['restock_suggestions']]
        self.assertIn('Spinach Bundle', restock_names)
        self.assertNotIn('Other Farmer Spinach', restock_names)
        self.assertNotIn('fct_b1@test.com', str(res.data))

    def test_admin_demand_overview_rbac_and_category_gap(self):
        self.client.force_authenticate(user=self.farmer1)
        self.assertEqual(self.client.get('/api/analytics/admin/demand-overview/').status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        res = self.client.get('/api/analytics/admin/demand-overview/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(res.data['summary']['active_waitlist_buyers'], 1)
        self.assertTrue(any(c['category_name'] == 'Demand Greens' for c in res.data['categories']))
        self.assertTrue(any(c['product_name'] == 'Spinach Bundle' for c in res.data['top_waitlisted_crops']))
