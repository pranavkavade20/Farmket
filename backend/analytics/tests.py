from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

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
