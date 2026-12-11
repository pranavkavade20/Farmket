import threading
from unittest.mock import patch

from django.contrib import admin as django_admin
from django.contrib.auth import get_user_model
from django.core.exceptions import PermissionDenied
from channels.testing import WebsocketCommunicator
from django.db import DatabaseError, close_old_connections, connection, transaction
from django.test import RequestFactory, override_settings
from rest_framework import status
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied
from rest_framework.test import APIClient, APITestCase, APITransactionTestCase
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken

from asgiref.sync import async_to_sync
from farmket.asgi import application
from accounts.models import AdminAuditLog, FarmerProfile
from accounts.services.auth_service import get_tokens_for_user
from accounts.services.governance_service import GovernanceService
from notifications.models import Notification, PushDeviceToken
from orders.models import Order
from products.models import Category, Product
from posts.models import Post

User = get_user_model()


class AdminGovernanceSecurityTests(APITestCase):
    def setUp(self):
        self.admin1 = User.objects.create_user(
            username='gov_admin1',
            email='gov_admin1@example.com',
            password='Password123!',
            user_type='admin',
            is_staff=True,
            is_active=True,
            is_verified=True,
        )
        self.admin2 = User.objects.create_user(
            username='gov_admin2',
            email='gov_admin2@example.com',
            password='Password123!',
            user_type='admin',
            is_staff=True,
            is_active=True,
            is_verified=True,
        )
        self.superuser = User.objects.create_superuser(
            username='gov_super',
            email='gov_super@example.com',
            password='Password123!',
            first_name='Super',
            last_name='Admin',
        )
        self.farmer_user = User.objects.create_user(
            username='gov_farmer1',
            email='gov_farmer1@example.com',
            password='Password123!',
            user_type='farmer',
            is_active=True,
            is_verified=True,  # Email verified, NOT Farmket producer verified
        )
        self.farmer_profile = FarmerProfile.objects.create(
            user=self.farmer_user,
            farm_name='Sunrise Acres',
            farm_size='6.50',
            location='Pune',
            latitude='18.520400',
            longitude='73.856700',
            organic_certified=False,
            rating='4.20',
            total_sales=12,
        )
        self.other_farmer = User.objects.create_user(
            username='gov_farmer2',
            email='gov_farmer2@example.com',
            password='Password123!',
            user_type='farmer',
            is_active=True,
            is_verified=True,
        )
        self.buyer = User.objects.create_user(
            username='gov_buyer1',
            email='gov_buyer1@example.com',
            password='Password123!',
            user_type='buyer',
            is_active=True,
            is_verified=True,
        )
        self.category = Category.objects.create(name='Vegetables', slug='veg-gov')
        self.product = Product.objects.create(
            farmer=self.farmer_user,
            category=self.category,
            name='Gov Tomatoes',
            description='Fresh',
            price=40,
            stock_quantity=10,
        )
        self.post = Post.objects.create(
            farmer=self.farmer_user,
            product=self.product,
            category=self.category,
            title='Harvest Update',
            description='Growing well',
            visibility='public',
            status='active',
        )

    def test_existing_email_verified_farmer_defaults_pending_and_public_api_privacy(self):
        # Email verification does not grant Farmket producer verification
        self.assertTrue(self.farmer_user.is_verified)
        self.assertEqual(self.farmer_profile.verification_status, 'pending')
        self.assertFalse(self.farmer_profile.is_farmer_verified)

        # Public stats count only verified FarmerProfiles, not email-verified users
        res_stats = self.client.get('/api/analytics/platform-stats/')
        self.assertEqual(res_stats.status_code, status.HTTP_200_OK)
        self.assertEqual(res_stats.data['verified_farmers'], 0)

        # Public, buyer, and unrelated farmer must NOT see private verification details
        for caller in (None, self.buyer, self.other_farmer):
            self.client.force_authenticate(user=caller)
            res_detail = self.client.get(f'/api/accounts/farmers/{self.farmer_profile.id}/')
            self.assertEqual(res_detail.status_code, status.HTTP_200_OK)
            self.assertIs(res_detail.data['is_farmer_verified'], False)
            self.assertIs(res_detail.data['user']['is_farmer_verified'], False)
            self.assertTrue(res_detail.data['user']['is_verified'])
            for secret_field in (
                'verification_status',
                'verification_notes',
                'verified_at',
                'verified_by',
                'verified_by_details',
                'latitude',
                'longitude',
            ):
                self.assertNotIn(secret_field, res_detail.data)

            res_feed = self.client.get('/api/posts/feed/')
            self.assertEqual(res_feed.status_code, status.HTTP_200_OK)
            feed_item = res_feed.data['results'][0]
            self.assertIs(feed_item['farmer']['is_farmer_verified'], False)
            self.assertNotIn('verification_status', feed_item['farmer'])

        # Owning farmer and Admin DO see full verification fields
        for privileged in (self.farmer_user, self.admin1):
            self.client.force_authenticate(user=privileged)
            res_priv = self.client.get(f'/api/accounts/farmers/{self.farmer_profile.id}/')
            self.assertEqual(res_priv.status_code, status.HTTP_200_OK)
            self.assertEqual(res_priv.data['verification_status'], 'pending')
            self.assertIn('verification_notes', res_priv.data)
            self.assertIn('verified_at', res_priv.data)
            self.assertIn('verified_by', res_priv.data)

    def test_farmer_cannot_self_verify_or_mutate_server_fields_while_preserving_organic_claim(self):
        self.client.force_authenticate(user=self.farmer_user)
        res = self.client.patch(
            f'/api/accounts/farmers/{self.farmer_profile.id}/',
            {
                'farm_name': 'Sunrise Organic Acres',
                'organic_certified': True,
                'verification_status': 'verified',
                'verification_notes': 'Self approved',
                'verified_by': self.farmer_user.id,
                'rating': '5.00',
                'total_sales': 9999,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.farmer_profile.refresh_from_db()
        self.assertEqual(self.farmer_profile.farm_name, 'Sunrise Organic Acres')
        self.assertTrue(self.farmer_profile.organic_certified)
        # Server-controlled fields remain unchanged; organic claim never grants verification
        self.assertEqual(self.farmer_profile.verification_status, 'pending')
        self.assertFalse(self.farmer_profile.is_farmer_verified)
        self.assertEqual(self.farmer_profile.verification_notes, '')
        self.assertIsNone(self.farmer_profile.verified_at)
        self.assertIsNone(self.farmer_profile.verified_by)
        self.assertEqual(str(self.farmer_profile.rating), '4.20')
        self.assertEqual(self.farmer_profile.total_sales, 12)

    def test_non_admin_blocked_from_all_governance_endpoints(self):
        endpoints = [
            ('get', '/api/accounts/users/'),
            ('post', f'/api/accounts/users/{self.buyer.id}/suspend/'),
            ('post', f'/api/accounts/users/{self.buyer.id}/reactivate/'),
            ('get', '/api/accounts/farmers/verification-queue/'),
            ('post', f'/api/accounts/farmers/{self.farmer_profile.id}/verify/'),
            ('post', f'/api/accounts/farmers/{self.farmer_profile.id}/reject-verification/'),
            ('get', '/api/accounts/audit-logs/'),
        ]
        for caller, expected in ((None, status.HTTP_401_UNAUTHORIZED), (self.buyer, status.HTTP_403_FORBIDDEN), (self.farmer_user, status.HTTP_403_FORBIDDEN)):
            self.client.force_authenticate(user=caller)
            for method, url in endpoints:
                res = getattr(self.client, method)(url, {'reason': 'Unauthorized test', 'notes': 'Attempt'}, format='json')
                self.assertEqual(res.status_code, expected, f'{method} {url} as {caller}')

    def test_farmer_verification_lifecycle_and_transitions(self):
        self.client.force_authenticate(user=self.admin1)

        # Reject requires non-blank reason >= 5 chars
        res_bad_rej = self.client.post(
            f'/api/accounts/farmers/{self.farmer_profile.id}/reject-verification/',
            {'reason': '   '},
            format='json',
        )
        self.assertEqual(res_bad_rej.status_code, status.HTTP_400_BAD_REQUEST)

        # Pending -> Rejected
        res_rej = self.client.post(
            f'/api/accounts/farmers/{self.farmer_profile.id}/reject-verification/',
            {'reason': 'Missing land registration proof'},
            format='json',
        )
        self.assertEqual(res_rej.status_code, status.HTTP_200_OK)
        self.assertEqual(res_rej.data['verification_status'], 'rejected')
        self.assertEqual(res_rej.data['verification_notes'], 'Missing land registration proof')

        # Repeated Reject -> 409
        res_rej_dup = self.client.post(
            f'/api/accounts/farmers/{self.farmer_profile.id}/reject-verification/',
            {'reason': 'Duplicate reject'},
            format='json',
        )
        self.assertEqual(res_rej_dup.status_code, status.HTTP_409_CONFLICT)

        # Public user sees only is_farmer_verified=False, never rejected status or reason
        self.client.force_authenticate(user=self.buyer)
        res_pub = self.client.get(f'/api/accounts/farmers/{self.farmer_profile.id}/')
        self.assertIs(res_pub.data['is_farmer_verified'], False)
        self.assertNotIn('verification_status', res_pub.data)
        self.assertNotIn('verification_notes', res_pub.data)

        # Owning farmer sees rejected status & notes
        self.client.force_authenticate(user=self.farmer_user)
        res_own = self.client.get(f'/api/accounts/farmers/{self.farmer_profile.id}/')
        self.assertEqual(res_own.data['verification_status'], 'rejected')
        self.assertEqual(res_own.data['verification_notes'], 'Missing land registration proof')

        # Re-review: Rejected -> Verified
        self.client.force_authenticate(user=self.admin1)
        with self.captureOnCommitCallbacks(execute=True):
            res_ver = self.client.post(
                f'/api/accounts/farmers/{self.farmer_profile.id}/verify/',
                {'notes': 'Documents verified on inspection'},
                format='json',
            )
        self.assertEqual(res_ver.status_code, status.HTTP_200_OK)
        self.assertEqual(res_ver.data['verification_status'], 'verified')
        self.assertIs(res_ver.data['is_farmer_verified'], True)
        self.assertEqual(res_ver.data['verified_by'], self.admin1.id)

        # Public platform stats now reflects 1 verified farmer
        res_stats = self.client.get('/api/analytics/platform-stats/')
        self.assertEqual(res_stats.data['verified_farmers'], 1)

        # Repeated Verify -> 409
        res_ver_dup = self.client.post(
            f'/api/accounts/farmers/{self.farmer_profile.id}/verify/',
            {'notes': 'Second verify'},
            format='json',
        )
        self.assertEqual(res_ver_dup.status_code, status.HTTP_409_CONFLICT)

        # Verified -> Rejected (revocation) succeeds with reason
        res_revoke = self.client.post(
            f'/api/accounts/farmers/{self.farmer_profile.id}/reject-verification/',
            {'reason': 'Verification revoked after compliance check'},
            format='json',
        )
        self.assertEqual(res_revoke.status_code, status.HTTP_200_OK)
        self.assertEqual(res_revoke.data['verification_status'], 'rejected')
        self.assertFalse(Notification.objects.filter(user=self.farmer_user, notification_type='system').count() < 1)

        # Verification queue filter works and rejects invalid values
        res_q = self.client.get('/api/accounts/farmers/verification-queue/?verification_status=rejected')
        self.assertEqual(res_q.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_q.data['results']), 1)
        self.assertEqual(
            self.client.get('/api/accounts/farmers/verification-queue/?verification_status=invalid').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_user_suspension_reactivation_session_and_last_admin_guards(self):
        # Issue active JWT, push token, and create historical order for buyer
        tokens = get_tokens_for_user(self.buyer)
        push_tok = PushDeviceToken.objects.create(
            user=self.buyer,
            token='ExponentPushToken[gov-buyer-1]',
            platform='android',
            is_active=True,
        )
        order = Order.objects.create(
            buyer=self.buyer,
            delivery_address='Mumbai',
            total_amount='200.00',
            payment_method='cod',
            payment_status='cod_pending',
        )

        # Verify buyer JWT currently works
        buyer_client = APIClient()
        buyer_client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        self.assertEqual(buyer_client.get('/api/accounts/me/').status_code, status.HTTP_200_OK)

        # LOW-01: Suspension requires non-empty reason >= 5 chars (400, user stays active, no audit log)
        self.client.force_authenticate(user=self.admin1)
        audit_count_before = AdminAuditLog.objects.count()
        for invalid_payload in ({}, {'reason': '     '}, {'reason': 'abcd'}):
            res_bad_susp = self.client.post(
                f'/api/accounts/users/{self.buyer.id}/suspend/',
                invalid_payload,
                format='json',
            )
            self.assertEqual(res_bad_susp.status_code, status.HTTP_400_BAD_REQUEST)
            self.buyer.refresh_from_db()
            self.assertTrue(self.buyer.is_active)
        self.assertEqual(AdminAuditLog.objects.count(), audit_count_before)

        # Admin governance: suspend buyer
        self.client.force_authenticate(user=self.admin1)
        with patch('services.notification_service._safe_group_send') as mock_ws:
            with self.captureOnCommitCallbacks(execute=True):
                res_susp = self.client.post(
                    f'/api/accounts/users/{self.buyer.id}/suspend/',
                    {'reason': 'Fraudulent order chargeback abuse'},
                    format='json',
                    REMOTE_ADDR='198.51.100.10',
                )
        self.assertEqual(res_susp.status_code, status.HTTP_200_OK)
        self.buyer.refresh_from_db()
        push_tok.refresh_from_db()
        self.assertFalse(self.buyer.is_active)
        self.assertFalse(push_tok.is_active)
        self.assertGreater(self.buyer.token_version, 1)
        self.assertTrue(BlacklistedToken.objects.filter(token__user=self.buyer).exists())
        # Broadcasted force disconnect to both notifications_user_ and user_ chat WS groups
        sent_groups = [c.args[0] for c in mock_ws.call_args_list]
        self.assertIn(f'notifications_user_{self.buyer.id}', sent_groups)
        self.assertIn(f'user_{self.buyer.id}', sent_groups)

        # Historical order preserved untouched
        self.assertTrue(Order.objects.filter(pk=order.pk).exists())

        # Old access JWT is rejected immediately on REST
        self.assertEqual(buyer_client.get('/api/accounts/me/').status_code, status.HTTP_401_UNAUTHORIZED)
        # Login is blocked while suspended
        self.assertEqual(
            APIClient().post('/api/accounts/login/', {'email': self.buyer.email, 'password': 'Password123!'}).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Duplicate suspend -> 409
        self.assertEqual(
            self.client.post(
                f'/api/accounts/users/{self.buyer.id}/suspend/',
                {'reason': 'Suspend again'},
                format='json',
            ).status_code,
            status.HTTP_409_CONFLICT,
        )

        # Self-suspension -> 400; Superuser suspension -> 403
        self.assertEqual(
            self.client.post(
                f'/api/accounts/users/{self.admin1.id}/suspend/',
                {'reason': 'Self suspend attempt'},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(
                f'/api/accounts/users/{self.superuser.id}/suspend/',
                {'reason': 'Superuser suspend attempt'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Superuser reactivation is also blocked (403)
        self.assertEqual(
            self.client.post(
                f'/api/accounts/users/{self.superuser.id}/reactivate/',
                {'reason': 'Superuser reactivate attempt'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        with self.assertRaises(DRFPermissionDenied):
            GovernanceService.reactivate_user(
                actor=self.admin1,
                target_user_id=self.superuser.id,
                reason='Direct service check',
            )

        # Suspend admin2 succeeds because admin1 remains active
        self.assertEqual(
            self.client.post(
                f'/api/accounts/users/{self.admin2.id}/suspend/',
                {'reason': 'Rotating admin2 off duty'},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )

        # Even if a staff-only superuser tries to suspend the LAST active Web Portal admin (admin1), blocked!
        self.client.force_authenticate(user=self.superuser)
        res_last_admin = self.client.post(
            f'/api/accounts/users/{self.admin1.id}/suspend/',
            {'reason': 'Attempt to remove last portal admin'},
            format='json',
        )
        self.assertEqual(res_last_admin.status_code, status.HTTP_409_CONFLICT)
        self.admin1.refresh_from_db()
        self.assertTrue(self.admin1.is_active)

        # Reactivate buyer -> active again, but old JWT & old push token stay invalid until fresh login
        self.client.force_authenticate(user=self.admin1)
        res_react = self.client.post(
            f'/api/accounts/users/{self.buyer.id}/reactivate/',
            {'reason': 'Issue resolved'},
            format='json',
        )
        self.assertEqual(res_react.status_code, status.HTTP_200_OK)
        self.buyer.refresh_from_db()
        push_tok.refresh_from_db()
        self.assertTrue(self.buyer.is_active)
        self.assertFalse(push_tok.is_active)
        self.assertEqual(buyer_client.get('/api/accounts/me/').status_code, status.HTTP_401_UNAUTHORIZED)

        # Fresh login succeeds after reactivation
        res_fresh = APIClient().post('/api/accounts/login/', {'email': self.buyer.email, 'password': 'Password123!'})
        self.assertEqual(res_fresh.status_code, status.HTTP_200_OK)

        # Generic UserViewSet unsafe methods remain blocked (405) without breaking auth flows
        self.assertEqual(self.client.post('/api/accounts/users/', {'username': 'x'}).status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertEqual(self.client.put(f'/api/accounts/users/{self.buyer.id}/', {'user_type': 'admin'}).status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertEqual(self.client.delete(f'/api/accounts/users/{self.buyer.id}/').status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_audit_log_immutability_and_transaction_rollback(self):
        self.client.force_authenticate(user=self.admin1)
        res = self.client.post(
            f'/api/accounts/farmers/{self.farmer_profile.id}/verify/',
            {'notes': 'Approved'},
            format='json',
            REMOTE_ADDR='203.0.113.55',
            HTTP_X_FORWARDED_FOR='1.2.3.4',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        log = AdminAuditLog.objects.latest('id')

        # TRUST_X_FORWARDED_FOR is False by default -> REMOTE_ADDR used cleanly (no XFF spoofing)
        self.assertEqual(log.ip_address, '203.0.113.55')
        self.assertEqual(log.actor_email, self.admin1.email)

        # Updating actor email later preserves original audit actor_email snapshot
        User.objects.filter(pk=self.admin1.pk).update(email='new_admin_email@example.com')
        log.refresh_from_db()
        self.assertEqual(log.actor_email, 'gov_admin1@example.com')

        # Layer 1 REST read-only check
        self.assertEqual(self.client.get('/api/accounts/audit-logs/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.post('/api/accounts/audit-logs/', {'action': 'fake'}).status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertEqual(self.client.put(f'/api/accounts/audit-logs/{log.id}/', {'reason': 'tampered'}).status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertEqual(self.client.patch(f'/api/accounts/audit-logs/{log.id}/', {'reason': 'tampered'}).status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertEqual(self.client.delete(f'/api/accounts/audit-logs/{log.id}/').status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

        # Layer 2 Django Admin immutability & FarmerProfileAdmin verification lock
        rf = RequestFactory()
        admin_req = rf.get('/admin/')
        admin_req.user = self.admin1
        audit_model_admin = django_admin.site._registry[AdminAuditLog]
        self.assertFalse(audit_model_admin.has_add_permission(admin_req))
        self.assertFalse(audit_model_admin.has_change_permission(admin_req, log))
        self.assertFalse(audit_model_admin.has_delete_permission(admin_req, log))
        self.assertNotIn('delete_selected', audit_model_admin.get_actions(admin_req))

        farmer_model_admin = django_admin.site._registry[FarmerProfile]
        self.assertIn('verification_status', farmer_model_admin.readonly_fields)
        self.assertIn('verification_notes', farmer_model_admin.readonly_fields)

        # Layer 3 ORM immutability (save, explicit-PK insert, delete, queryset update, queryset delete, bulk_update)
        with self.assertRaises(PermissionDenied):
            AdminAuditLog(
                pk=999999,
                actor=self.admin1,
                action='explicit.pk',
                target_type='user',
                target_id=self.buyer.id,
                reason='Explicit PK insert bypass attempt',
            ).save()
        with self.assertRaises(PermissionDenied):
            log.reason = 'tampered'
            log.save()
        with self.assertRaises(PermissionDenied):
            log.delete()
        with self.assertRaises(PermissionDenied):
            AdminAuditLog.objects.filter(pk=log.pk).update(reason='tampered')
        with self.assertRaises(PermissionDenied):
            AdminAuditLog.objects.filter(pk=log.pk).delete()
        with self.assertRaises(PermissionDenied):
            AdminAuditLog.objects.bulk_update([log], ['reason'])

        # Actor deletion blocked via PROTECT
        with self.assertRaises(Exception):
            self.admin1.delete()

        # Layer 4 PostgreSQL trigger protection against raw SQL UPDATE / DELETE
        if connection.vendor == 'postgresql':
            with self.assertRaises(DatabaseError):
                with transaction.atomic():
                    with connection.cursor() as cur:
                        cur.execute("UPDATE accounts_adminauditlog SET reason = 'raw_hack' WHERE id = %s", [log.id])
            with self.assertRaises(DatabaseError):
                with transaction.atomic():
                    with connection.cursor() as cur:
                        cur.execute("DELETE FROM accounts_adminauditlog WHERE id = %s", [log.id])

        # Audit insertion failure rolls back governance change cleanly & suppresses on_commit notification
        notif_before = Notification.objects.filter(user=self.buyer).count()
        with patch('accounts.services.governance_service.AdminAuditService.record', side_effect=RuntimeError('Audit DB down')):
            with self.assertRaises(RuntimeError):
                GovernanceService.suspend_user(
                    actor=self.admin1,
                    target_user_id=self.buyer.id,
                    reason='Should roll back',
                )
        self.buyer.refresh_from_db()
        self.assertTrue(self.buyer.is_active)
        self.assertEqual(Notification.objects.filter(user=self.buyer).count(), notif_before)

        # Same rollback guarantee on farmer verification + notification
        notif_f_before = Notification.objects.filter(user=self.farmer_user).count()
        with patch('accounts.services.governance_service.AdminAuditService.record', side_effect=RuntimeError('Audit DB down')):
            with self.assertRaises(RuntimeError):
                GovernanceService.reject_farmer(
                    actor=self.admin1,
                    farmer_profile_id=self.farmer_profile.id,
                    reason='Should roll back',
                )
        self.farmer_profile.refresh_from_db()
        self.assertEqual(self.farmer_profile.verification_status, 'verified')
        self.assertEqual(Notification.objects.filter(user=self.farmer_user).count(), notif_f_before)

    @override_settings(TRUST_X_FORWARDED_FOR=True)
    def test_audit_ip_parses_xff_only_when_explicitly_trusted(self):
        self.client.force_authenticate(user=self.admin1)
        res = self.client.post(
            f'/api/accounts/farmers/{self.farmer_profile.id}/verify/',
            {'notes': 'XFF test'},
            format='json',
            HTTP_X_FORWARDED_FOR='198.51.100.77, 10.0.0.1',
            REMOTE_ADDR='10.0.0.1',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        log = AdminAuditLog.objects.latest('id')
        self.assertEqual(log.ip_address, '198.51.100.77')


class ConcurrentAdminSuspensionTests(APITransactionTestCase):
    def test_concurrent_suspension_of_last_two_admins_allows_only_one(self):
        admin_a = User.objects.create_user(
            username='conc_admin_a',
            email='conc_admin_a@example.com',
            password='Password123!',
            user_type='admin',
            is_staff=True,
            is_active=True,
        )
        admin_b = User.objects.create_user(
            username='conc_admin_b',
            email='conc_admin_b@example.com',
            password='Password123!',
            user_type='admin',
            is_staff=True,
            is_active=True,
        )

        barrier = threading.Barrier(2)
        statuses = []
        lock = threading.Lock()

        def worker(actor, target_id):
            close_old_connections()
            client = APIClient()
            client.force_authenticate(user=actor)
            try:
                barrier.wait(timeout=5)
                res = client.post(
                    f'/api/accounts/users/{target_id}/suspend/',
                    {'reason': 'Concurrent suspension race check'},
                    format='json',
                )
                with lock:
                    statuses.append(res.status_code)
            finally:
                close_old_connections()

        t1 = threading.Thread(target=worker, args=(admin_a, admin_b.id))
        t2 = threading.Thread(target=worker, args=(admin_b, admin_a.id))
        t1.start()
        t2.start()
        t1.join(timeout=15)
        t2.join(timeout=15)

        self.assertEqual(sorted(statuses), [status.HTTP_200_OK, status.HTTP_409_CONFLICT])
        active_portal_admins = User.objects.filter(user_type='admin', is_active=True).count()
        self.assertEqual(active_portal_admins, 1)

    def test_suspended_user_rejected_on_notification_and_chat_websockets(self):
        admin_u = User.objects.create_user(
            username='ws_gov_admin',
            email='ws_gov_admin@example.com',
            password='Password123!',
            user_type='admin',
            is_staff=True,
            is_active=True,
        )
        buyer_u = User.objects.create_user(
            username='ws_gov_buyer',
            email='ws_gov_buyer@example.com',
            password='Password123!',
            user_type='buyer',
            is_active=True,
        )
        tokens = get_tokens_for_user(buyer_u)

        GovernanceService.suspend_user(
            actor=admin_u,
            target_user_id=buyer_u.id,
            reason='WS revocation check on suspend',
        )

        async def _verify_ws_closed():
            comm_notif = WebsocketCommunicator(application, f"/ws/notifications/?token={tokens['access']}")
            conn_n, code_n = await comm_notif.connect()
            self.assertFalse(conn_n)
            self.assertEqual(code_n, 4001)
            await comm_notif.disconnect()

            comm_chat = WebsocketCommunicator(application, f"/ws/chat/global/?token={tokens['access']}")
            conn_c, code_c = await comm_chat.connect()
            self.assertFalse(conn_c)
            self.assertEqual(code_c, 4001)
            await comm_chat.disconnect()

        async_to_sync(_verify_ws_closed)()
