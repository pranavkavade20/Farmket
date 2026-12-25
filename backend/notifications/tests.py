import json
from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch
import urllib.error

from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import transaction
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from accounts.services import get_tokens_for_user, invalidate_user_sessions
from chat.middleware import JWTAuthMiddleware
from chat.routing import websocket_urlpatterns as chat_ws_urls
from crops.models import CropGrowth, Waitlist
from crops.tasks import notify_waitlist_for_crop
from notifications.models import Notification, NotificationDelivery, PushDeviceToken
from notifications.routing import websocket_urlpatterns as notif_ws_urls
from notifications.tasks import (
    build_expo_push_payload,
    check_expo_push_receipts,
    deliver_pending_push_notifications,
    recover_pending_push_deliveries,
)
from orders.models import Cart, CartItem, Order, Refund
from products.models import Category, Product
from services.notification_service import NotificationService
from services.order_service import OrderService
from services.payment_service import PaymentGatewayError, PaymentService

User = get_user_model()

IN_MEMORY_CHANNEL_LAYER = {
    'default': {
        'BACKEND': 'channels.layers.InMemoryChannelLayer',
    }
}


def _ws_app():
    return JWTAuthMiddleware(URLRouter(chat_ws_urls + notif_ws_urls))


class NotificationModelAndDedupeTests(TestCase):
    def setUp(self):
        self.buyer = User.objects.create_user(
            username='notif_buyer',
            email='notif_buyer@example.com',
            password='Password123!',
            first_name='Notif',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.client = APIClient()

    def test_empty_and_whitespace_dedupe_keys_normalize_to_null(self):
        n1 = NotificationService.notify_user(
            user=self.buyer,
            notification_type='system',
            title='First',
            message='Message 1',
            dedupe_key='',
        )
        n2 = NotificationService.notify_user(
            user=self.buyer,
            notification_type='system',
            title='Second',
            message='Message 2',
            dedupe_key='   ',
        )
        self.assertIsNone(n1.dedupe_key)
        self.assertIsNone(n2.dedupe_key)
        self.assertEqual(Notification.objects.filter(user=self.buyer).count(), 2)

    def test_non_empty_dedupe_key_prevents_duplicates_even_with_whitespace(self):
        n1 = NotificationService.notify_user(
            user=self.buyer,
            notification_type='order_update',
            title='Order Paid',
            message='Paid once',
            dedupe_key='  order_pay_101  ',
        )
        n2 = NotificationService.notify_user(
            user=self.buyer,
            notification_type='order_update',
            title='Order Paid Duplicate',
            message='Should not duplicate',
            dedupe_key='order_pay_101',
        )
        self.assertIsNotNone(n1)
        self.assertIsNone(n2)
        self.assertEqual(Notification.objects.filter(user=self.buyer, dedupe_key='order_pay_101').count(), 1)

    def test_unread_count_and_mark_read_rest_endpoints(self):
        for i in range(4):
            Notification.objects.create(
                user=self.buyer,
                notification_type='system',
                title=f'Alert {i}',
                message='Body',
                is_read=(i == 0),
            )
        self.client.force_authenticate(user=self.buyer)
        resp = self.client.get('/api/notifications/unread-count/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['unread_count'], 3)

        unread_id = Notification.objects.filter(user=self.buyer, is_read=False).first().id
        patch_resp = self.client.patch(f'/api/notifications/{unread_id}/', {'is_read': True}, format='json')
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)

        resp2 = self.client.get('/api/notifications/unread-count/')
        self.assertEqual(resp2.data['unread_count'], 2)

        all_resp = self.client.post('/api/notifications/mark_all_read/')
        self.assertEqual(all_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(all_resp.data['unread_count'], 0)


@override_settings(CHANNEL_LAYERS=IN_MEMORY_CHANNEL_LAYER)
class NotificationWebSocketSecurityTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.buyer_a = User.objects.create_user(
            username='ws_notif_buyera',
            email='ws_notif_buyera@example.com',
            password='Password123!',
            first_name='Buyer',
            last_name='A',
            user_type='buyer',
            gender='female',
        )
        self.buyer_b = User.objects.create_user(
            username='ws_notif_buyerb',
            email='ws_notif_buyerb@example.com',
            password='Password123!',
            first_name='Buyer',
            last_name='B',
            user_type='buyer',
            gender='male',
        )
        self.admin = User.objects.create_user(
            username='ws_notif_admin',
            email='ws_notif_admin@example.com',
            password='Password123!',
            first_name='Web',
            last_name='Admin',
            user_type='admin',
            is_staff=True,
            gender='male',
        )

    def test_ws_rejects_unauthenticated_invalid_inactive_and_revoked_tokens(self):
        stale_tokens = get_tokens_for_user(self.buyer_a)
        invalidate_user_sessions(self.buyer_a)
        inactive_tokens = get_tokens_for_user(self.buyer_b)
        self.buyer_b.is_active = False
        self.buyer_b.save(update_fields=['is_active'])

        async def run():
            app = _ws_app()
            c1 = WebsocketCommunicator(app, '/ws/notifications/')
            connected, _ = await c1.connect()
            self.assertFalse(connected)

            c2 = WebsocketCommunicator(app, '/ws/notifications/?token=bad.jwt.token')
            connected, _ = await c2.connect()
            self.assertFalse(connected)

            c3 = WebsocketCommunicator(app, f"/ws/notifications/?token={stale_tokens['access']}")
            connected, _ = await c3.connect()
            self.assertFalse(connected)

            c4 = WebsocketCommunicator(
                app,
                '/ws/notifications/',
                headers=[(b'authorization', f"Bearer {inactive_tokens['access']}".encode())],
            )
            connected, _ = await c4.connect()
            self.assertFalse(connected)

        from asgiref.sync import async_to_sync
        async_to_sync(run)()

    def test_ws_isolation_readonly_policy_admin_no_presence_and_force_disconnect(self):
        from asgiref.sync import async_to_sync

        tokens_a = get_tokens_for_user(self.buyer_a)
        tokens_b = get_tokens_for_user(self.buyer_b)
        tokens_admin = get_tokens_for_user(self.admin)

        async def run():
            app = _ws_app()
            comm_a1 = WebsocketCommunicator(app, f"/ws/notifications/?token={tokens_a['access']}")
            comm_a2 = WebsocketCommunicator(app, f"/ws/notifications/?token={tokens_a['access']}")
            comm_b = WebsocketCommunicator(app, f"/ws/notifications/?token={tokens_b['access']}")
            comm_admin = WebsocketCommunicator(app, f"/ws/notifications/?token={tokens_admin['access']}")

            self.assertTrue((await comm_a1.connect())[0])
            self.assertTrue((await comm_a2.connect())[0])
            self.assertTrue((await comm_b.connect())[0])
            self.assertTrue((await comm_admin.connect())[0])

            # Admin connecting to /ws/notifications/ must never touch chat online presence cache
            self.assertIsNone(cache.get(f"user_online_{self.admin.id}"))

            # Ping succeeds
            await comm_a1.send_json_to({'type': 'ping'})
            pong = await comm_a1.receive_json_from()
            self.assertEqual(pong['type'], 'pong')

            # Arbitrary mark_read over WS is rejected and leaves DB untouched
            notif = await self._create_notif_async(self.buyer_a)
            msg_a1 = await comm_a1.receive_json_from()
            msg_a2 = await comm_a2.receive_json_from()
            self.assertEqual(msg_a1['type'], 'notification.created')
            self.assertEqual(msg_a1['notification']['id'], notif.id)
            self.assertEqual(msg_a2['notification']['id'], notif.id)
            self.assertTrue(await comm_b.receive_nothing(timeout=0.1))

            await comm_a1.send_json_to({'type': 'mark_read', 'id': notif.id})
            err = await comm_a1.receive_json_from()
            self.assertEqual(err['type'], 'error')
            self.assertEqual(err['code'], 'unsupported_action')

            # REST read sync broadcasts across both Buyer A sessions
            await self._mark_read_rest_async(self.buyer_a, notif.id)
            sync_a1 = await comm_a1.receive_json_from()
            sync_a2 = await comm_a2.receive_json_from()
            self.assertEqual(sync_a1['type'], 'notification.read')
            self.assertEqual(sync_a1['unread_count'], 0)
            self.assertEqual(sync_a2['type'], 'notification.read')

            # Revoking sessions triggers immediate auth.force_disconnect and closes sockets
            await self._invalidate_sessions_async(self.buyer_a)
            forced_a1 = await comm_a1.receive_json_from()
            self.assertEqual(forced_a1['type'], 'auth.force_disconnect')
            closed_msg = await comm_a1.receive_output()
            self.assertEqual(closed_msg['type'], 'websocket.close')
            self.assertEqual(closed_msg['code'], 4001)

            await comm_a2.disconnect()
            await comm_b.disconnect()
            await comm_admin.disconnect()

        async_to_sync(run)()

    def _create_notif_async(self, user):
        from channels.db import database_sync_to_async

        @database_sync_to_async
        def _do():
            return NotificationService.notify_user(
                user=user,
                notification_type='order_update',
                title='Isolated Order Alert',
                message='Only for Buyer A',
                data={'order_id': 77},
            )

        return _do()

    def _mark_read_rest_async(self, user, notif_id):
        from channels.db import database_sync_to_async

        @database_sync_to_async
        def _do():
            client = APIClient()
            client.force_authenticate(user=user)
            resp = client.patch(f'/api/notifications/{notif_id}/', {'is_read': True}, format='json')
            assert resp.status_code == 200

        return _do()

    def _invalidate_sessions_async(self, user):
        from channels.db import database_sync_to_async

        @database_sync_to_async
        def _do():
            invalidate_user_sessions(user)

        return _do()


class PushTokenLifecycleTests(TestCase):
    def setUp(self):
        self.farmer = User.objects.create_user(
            username='push_farmer',
            email='push_farmer@example.com',
            password='Password123!',
            first_name='Push',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='push_buyer',
            email='push_buyer@example.com',
            password='Password123!',
            first_name='Push',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.admin = User.objects.create_user(
            username='push_admin',
            email='push_admin@example.com',
            password='Password123!',
            first_name='Push',
            last_name='Admin',
            user_type='admin',
            is_staff=True,
            gender='male',
        )
        self.client = APIClient()

    def test_admin_rejected_and_buyer_farmer_reassignment_and_logout_cleanup(self):
        # Admin cannot register or list mobile push tokens
        self.client.force_authenticate(user=self.admin)
        admin_post = self.client.post(
            '/api/notifications/push-tokens/',
            {'token': 'ExponentPushToken[adminBlocked123]', 'platform': 'android'},
            format='json',
        )
        self.assertEqual(admin_post.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(PushDeviceToken.objects.count(), 0)

        # Invalid token format rejected
        self.client.force_authenticate(user=self.farmer)
        bad_post = self.client.post(
            '/api/notifications/push-tokens/',
            {'token': 'not-an-expo-token', 'platform': 'android'},
            format='json',
        )
        self.assertEqual(bad_post.status_code, status.HTTP_400_BAD_REQUEST)

        # Farmer registers shared device token
        shared_token = 'ExponentPushToken[sharedDeviceABC_123]'
        r1 = self.client.post(
            '/api/notifications/push-tokens/',
            {'token': shared_token, 'platform': 'android', 'device_id': 'pixel-7'},
            format='json',
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PushDeviceToken.objects.get(token=shared_token).user, self.farmer)

        # Buyer registers same token -> reassigned atomically without duplicate rows
        self.client.force_authenticate(user=self.buyer)
        r2 = self.client.post(
            '/api/notifications/push-tokens/',
            {'token': shared_token, 'platform': 'android', 'device_id': 'pixel-7'},
            format='json',
        )
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.assertEqual(PushDeviceToken.objects.filter(token=shared_token).count(), 1)
        row = PushDeviceToken.objects.get(token=shared_token)
        self.assertEqual(row.user, self.buyer)
        self.assertTrue(row.is_active)

        # Farmer cannot deactivate Buyer's token
        self.client.force_authenticate(user=self.farmer)
        deact_other = self.client.post(
            '/api/notifications/push-tokens/deactivate/',
            {'token': shared_token},
            format='json',
        )
        self.assertEqual(deact_other.status_code, status.HTTP_200_OK)
        self.assertEqual(deact_other.data['deactivated'], 0)
        row.refresh_from_db()
        self.assertTrue(row.is_active)

        # Logout deactivates passed push_token; LogoutAll deactivates remaining active tokens
        tokens_buyer = get_tokens_for_user(self.buyer)
        self.client.force_authenticate(user=self.buyer)
        logout_resp = self.client.post(
            '/api/accounts/logout/',
            {'refresh': tokens_buyer['refresh'], 'push_token': shared_token},
            format='json',
        )
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)
        row.refresh_from_db()
        self.assertFalse(row.is_active)

        second_token = 'ExpoPushToken[buyerSecondDevice99]'
        self.client.post(
            '/api/notifications/push-tokens/',
            {'token': second_token, 'platform': 'ios'},
            format='json',
        )
        self.assertTrue(PushDeviceToken.objects.get(token=second_token).is_active)
        logout_all_resp = self.client.post('/api/accounts/logout-all/', {}, format='json')
        self.assertEqual(logout_all_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(PushDeviceToken.objects.get(token=second_token).is_active)


class ExpoPushDeliveryRecoveryAndReceiptsTests(TestCase):
    def setUp(self):
        self.buyer = User.objects.create_user(
            username='deliv_buyer',
            email='deliv_buyer@example.com',
            password='Password123!',
            first_name='Deliv',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.admin = User.objects.create_user(
            username='deliv_admin',
            email='deliv_admin@example.com',
            password='Password123!',
            first_name='Deliv',
            last_name='Admin',
            user_type='admin',
            is_staff=True,
            gender='male',
        )
        self.token1 = PushDeviceToken.objects.create(
            user=self.buyer,
            token='ExponentPushToken[deviceOne111]',
            platform='android',
            is_active=True,
        )
        self.token2 = PushDeviceToken.objects.create(
            user=self.buyer,
            token='ExponentPushToken[deviceTwo222]',
            platform='ios',
            is_active=True,
        )

    @patch('notifications.tasks._post_expo_json')
    def test_per_device_partial_failure_retry_and_no_duplicate_on_succeeded_device(self, mock_post):
        mock_post.side_effect = [
            {
                'data': [
                    {'status': 'ok', 'id': 'ticket-dev-1'},
                    {'status': 'error', 'message': 'Rate limit', 'details': {'error': 'MessageRateExceeded'}},
                ]
            },
            {
                'data': [
                    {'status': 'ok', 'id': 'ticket-dev-2'},
                ]
            },
        ]

        with self.captureOnCommitCallbacks(execute=True):
            notif = NotificationService.notify_user(
                user=self.buyer,
                notification_type='order_update',
                title='Order Update: ORD-999',
                message='Your order is processing.',
                data={'kind': 'item_status', 'order_id': 999, 'buyer_email': 'secret@example.com'},
            )

        deliveries = list(NotificationDelivery.objects.filter(notification=notif).order_by('id'))
        self.assertEqual(len(deliveries), 2)
        d1, d2 = deliveries[0], deliveries[1]
        self.assertEqual(d1.status, NotificationDelivery.STATUS_SUBMITTED)
        self.assertEqual(d1.expo_ticket_id, 'ticket-dev-1')
        self.assertEqual(d2.status, NotificationDelivery.STATUS_FAILED_RETRYABLE)
        self.assertEqual(d2.attempt_count, 1)

        # Privacy check: sensitive keys stripped from build_expo_push_payload
        payload = build_expo_push_payload(d1)
        self.assertNotIn('buyer_email', payload['data'])
        self.assertEqual(payload['data']['order_id'], 999)
        self.assertEqual(payload['channelId'], 'orders')

        # Advance retry window and re-run -> ONLY Device 2 is sent
        d2.next_attempt_at = timezone.now() - timedelta(seconds=5)
        d2.save(update_fields=['next_attempt_at'])
        result = deliver_pending_push_notifications.run([d1.id, d2.id])
        self.assertEqual(result['claimed'], 1)
        self.assertEqual(result['submitted'], 1)
        self.assertEqual(len(mock_post.call_args_list[1][0][1]), 1)
        self.assertEqual(mock_post.call_args_list[1][0][1][0]['to'], self.token2.token)

    @patch('notifications.tasks._post_expo_json')
    def test_device_not_registered_and_receipt_states_including_expired(self, mock_post):
        notif = Notification.objects.create(
            user=self.buyer,
            notification_type='payment_update',
            title='Payment Verified',
            message='Invoice ready.',
        )
        d_ok = NotificationDelivery.objects.create(
            notification=notif,
            device_token=self.token1,
            status=NotificationDelivery.STATUS_SUBMITTED,
            expo_ticket_id='ticket-ok',
            submitted_at=timezone.now() - timedelta(minutes=20),
        )
        d_dead = NotificationDelivery.objects.create(
            notification=notif,
            device_token=self.token2,
            status=NotificationDelivery.STATUS_SUBMITTED,
            expo_ticket_id='ticket-dead',
            submitted_at=timezone.now() - timedelta(minutes=20),
        )
        token3 = PushDeviceToken.objects.create(
            user=self.buyer,
            token='ExponentPushToken[deviceThree333]',
            platform='android',
            is_active=True,
        )
        d_expired = NotificationDelivery.objects.create(
            notification=notif,
            device_token=token3,
            status=NotificationDelivery.STATUS_SUBMITTED,
            expo_ticket_id='ticket-missing',
            submitted_at=timezone.now() - timedelta(hours=25),
        )

        mock_post.return_value = {
            'data': {
                'ticket-ok': {'status': 'ok'},
                'ticket-dead': {
                    'status': 'error',
                    'message': 'Unregistered',
                    'details': {'error': 'DeviceNotRegistered'},
                },
            }
        }

        res = check_expo_push_receipts.run([d_ok.id, d_dead.id, d_expired.id])
        self.assertEqual(res['delivered'], 1)
        self.assertEqual(res['failed_permanent'], 1)
        self.assertEqual(res['receipt_expired'], 1)

        d_ok.refresh_from_db()
        d_dead.refresh_from_db()
        d_expired.refresh_from_db()
        self.token2.refresh_from_db()
        self.assertEqual(d_ok.status, NotificationDelivery.STATUS_DELIVERED)
        self.assertEqual(d_dead.status, NotificationDelivery.STATUS_FAILED_PERMANENT)
        self.assertFalse(self.token2.is_active)
        # Crucial check: expired receipts NEVER falsely report delivered
        self.assertEqual(d_expired.status, NotificationDelivery.STATUS_RECEIPT_EXPIRED)

    @patch('services.notification_service._safe_enqueue_push')
    @patch('notifications.tasks._post_expo_json')
    def test_broker_outage_recovery_sweeper_recovers_pending_and_stale_processing(
        self, mock_post, mock_enqueue
    ):
        mock_enqueue.side_effect = lambda ids: None  # Simulate dropped/failed enqueue call on commit
        mock_post.return_value = {'data': [{'status': 'ok', 'id': 'recovered-ticket-1'}, {'status': 'ok', 'id': 'recovered-ticket-2'}]}

        with self.captureOnCommitCallbacks(execute=True):
            notif = NotificationService.notify_user(
                user=self.buyer,
                notification_type='order_update',
                title='Recoverable Alert',
                message='Broker was temporarily down.',
            )

        deliveries = list(NotificationDelivery.objects.filter(notification=notif).order_by('id'))
        self.assertTrue(all(d.status == NotificationDelivery.STATUS_PENDING for d in deliveries))

        # Make one delivery simulate a crashed worker lease (>5 min in processing)
        stale = deliveries[1]
        stale.status = NotificationDelivery.STATUS_PROCESSING
        stale.attempt_count = 1
        stale.save(update_fields=['status', 'attempt_count'])
        NotificationDelivery.objects.filter(pk=stale.pk).update(
            updated_at=timezone.now() - timedelta(minutes=10)
        )

        rec = recover_pending_push_deliveries.run()
        self.assertEqual(rec['released_stale'], 1)
        self.assertEqual(rec['due_count'], 2)

        for d in deliveries:
            d.refresh_from_db()
            self.assertEqual(d.status, NotificationDelivery.STATUS_SUBMITTED)

    @patch('notifications.tasks._post_expo_json')
    def test_network_timeout_marks_failed_retryable_honestly_with_backoff(self, mock_post):
        mock_post.side_effect = urllib.error.URLError('timed out')
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                notif = NotificationService.notify_user(
                    user=self.buyer,
                    notification_type='system',
                    title='Timeout Test',
                    message='Msg',
                )
        deliver_pending_push_notifications.run(
            list(NotificationDelivery.objects.filter(notification=notif).values_list('id', flat=True))
        )
        for d in NotificationDelivery.objects.filter(notification=notif):
            self.assertEqual(d.status, NotificationDelivery.STATUS_FAILED_RETRYABLE)
            self.assertEqual(d.attempt_count, 1)
            self.assertGreater(d.next_attempt_at, timezone.now())

    def test_admin_never_gets_push_delivery_rows(self):
        with self.captureOnCommitCallbacks(execute=True):
            notif = NotificationService.notify_user(
                user=self.admin,
                notification_type='refund_update',
                title='Admin Only Alert',
                message='Retry needed',
                send_push=True,  # Even if caller forgets send_push=False, service enforces no Admin push
            )
        self.assertIsNotNone(notif)
        self.assertEqual(NotificationDelivery.objects.filter(notification=notif).count(), 0)


class BusinessEventAndRollbackNotificationTests(TestCase):
    def setUp(self):
        self.buyer = User.objects.create_user(
            username='ev_buyer',
            email='ev_buyer@example.com',
            password='Password123!',
            first_name='Ev',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.farmer1 = User.objects.create_user(
            username='ev_farmer1',
            email='ev_farmer1@example.com',
            password='Password123!',
            first_name='Ev',
            last_name='Farmer1',
            user_type='farmer',
            gender='male',
        )
        self.farmer2 = User.objects.create_user(
            username='ev_farmer2',
            email='ev_farmer2@example.com',
            password='Password123!',
            first_name='Ev',
            last_name='Farmer2',
            user_type='farmer',
            gender='male',
        )
        self.admin = User.objects.create_user(
            username='ev_admin',
            email='ev_admin@example.com',
            password='Password123!',
            first_name='Ev',
            last_name='Admin',
            user_type='admin',
            is_staff=True,
            gender='male',
        )
        self.cat = Category.objects.create(name='Grains', slug='grains')
        self.p1 = Product.objects.create(
            farmer=self.farmer1,
            category=self.cat,
            name='Wheat',
            description='Fresh wheat',
            price=Decimal('100.00'),
            unit='kg',
            stock_quantity=20,
            is_available=True,
        )
        self.p2 = Product.objects.create(
            farmer=self.farmer2,
            category=self.cat,
            name='Millet',
            description='Fresh millet',
            price=Decimal('150.00'),
            unit='kg',
            stock_quantity=20,
            is_available=True,
        )
        PushDeviceToken.objects.create(
            user=self.buyer,
            token='ExponentPushToken[evBuyerTok]',
            platform='android',
            is_active=True,
        )

    @patch('services.notification_service._safe_group_send')
    @patch('services.notification_service._safe_enqueue_push')
    def test_transaction_rollback_emits_zero_notifications_or_push(self, mock_push, mock_ws):
        with self.assertRaises(RuntimeError):
            with self.captureOnCommitCallbacks(execute=True):
                with transaction.atomic():
                    NotificationService.notify_user(
                        user=self.buyer,
                        notification_type='order_update',
                        title='Should Roll Back',
                        message='Rolled back',
                    )
                    raise RuntimeError('force rollback')
        self.assertEqual(Notification.objects.count(), 0)
        self.assertEqual(NotificationDelivery.objects.count(), 0)
        mock_push.assert_not_called()
        mock_ws.assert_not_called()

    def test_online_checkout_does_not_notify_farmer_until_payment_verified_and_dedupes_webhook(self):
        client = APIClient()
        client.force_authenticate(user=self.buyer)
        cart = Cart.objects.create(buyer=self.buyer)
        CartItem.objects.create(cart=cart, product=self.p1, quantity=2, is_prebooking=False)

        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                resp = client.post(
                    '/api/orders/orders/',
                    {'delivery_address': 'Addr 1', 'payment_method': 'online'},
                    format='json',
                )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        order_id = resp.data['id']
        provider_order_id = resp.data['payment_session']['provider_order_id']

        # Farmer must NOT be notified while online order is still pending_payment
        self.assertEqual(Notification.objects.filter(user=self.farmer1).count(), 0)
        buyer_pending = Notification.objects.get(user=self.buyer)
        self.assertEqual(buyer_pending.data['kind'], 'payment_pending')
        self.assertEqual(NotificationDelivery.objects.filter(notification=buyer_pending).count(), 0)

        # Failed payment notifies Buyer (push eligible) and still not Farmer
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                fail_resp = client.post(
                    '/api/orders/payments/fail/',
                    {'provider_order_id': provider_order_id, 'reason': 'Bank declined', 'cancelled': False},
                    format='json',
                )
        self.assertEqual(fail_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(Notification.objects.filter(user=self.farmer1).count(), 0)
        self.assertTrue(
            Notification.objects.filter(user=self.buyer, notification_type='payment_update', title__startswith='Payment Failed').exists()
        )

        # Retry + complete payment + replay webhook -> Buyer & Farmer notified ONCE each
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                retry_resp = client.post(f'/api/orders/orders/{order_id}/retry-payment/', {}, format='json')
                new_prov_order_id = retry_resp.data['payment_session']['provider_order_id']
                sbx_resp = client.post(
                    '/api/orders/payments/sandbox/complete/',
                    {'provider_order_id': new_prov_order_id, 'outcome': 'success'},
                    format='json',
                )
        self.assertEqual(sbx_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(Notification.objects.filter(user=self.farmer1, notification_type='order_update').count(), 1)
        self.assertEqual(
            Notification.objects.filter(user=self.buyer, title__startswith='Payment Verified').count(),
            1,
        )

        # Replay webhook payment.captured -> dedupe prevents duplicate notifications
        from services.payment_service import SandboxPaymentAdapter
        adapter = SandboxPaymentAdapter()
        wh_body = json.dumps({
            'event': 'payment.captured',
            'event_id': 'evt_dedupe_check_1',
            'payload': {'payment': {'entity': {'id': 'pay_wh_1', 'order_id': new_prov_order_id}}},
        }).encode('utf-8')
        sig = adapter.sign_webhook_payload(wh_body)
        anon_client = APIClient()
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                wh_resp = anon_client.post(
                    '/api/orders/payments/webhook/',
                    data=wh_body,
                    content_type='application/json',
                    HTTP_X_RAZORPAY_SIGNATURE=sig,
                )
        self.assertEqual(wh_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(Notification.objects.filter(user=self.farmer1, notification_type='order_update').count(), 1)
        self.assertEqual(
            Notification.objects.filter(user=self.buyer, title__startswith='Payment Verified').count(),
            1,
        )

    def test_multi_farmer_cod_delivery_vs_collection_and_admin_collection(self):
        cart = Cart.objects.create(buyer=self.buyer)
        CartItem.objects.create(cart=cart, product=self.p1, quantity=1, is_prebooking=False)
        CartItem.objects.create(cart=cart, product=self.p2, quantity=1, is_prebooking=False)

        client = APIClient()
        client.force_authenticate(user=self.buyer)
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                resp = client.post(
                    '/api/orders/orders/',
                    {'delivery_address': 'Addr 2', 'payment_method': 'cod'},
                    format='json',
                )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(pk=resp.data['id'])
        item1 = order.items.get(farmer=self.farmer1)
        item2 = order.items.get(farmer=self.farmer2)

        # Both distinct farmers and buyer notified on COD order creation
        self.assertEqual(Notification.objects.filter(user=self.farmer1, notification_type='order_update').count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.farmer2, notification_type='order_update').count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.buyer, notification_type='order_update').count(), 1)

        # Both farmers process & ship; buyer marks both delivered
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                OrderService.transition_order_item_status(item1.id, 'processing', self.farmer1)
                OrderService.transition_order_item_status(item1.id, 'shipped', self.farmer1)
                OrderService.transition_order_item_status(item1.id, 'delivered', self.buyer)
                OrderService.transition_order_item_status(item2.id, 'processing', self.farmer2)
                OrderService.transition_order_item_status(item2.id, 'shipped', self.farmer2)
                OrderService.transition_order_item_status(item2.id, 'delivered', self.buyer)

        # Delivery confirmation must remind farmer about cash collection and NOT mark COD paid
        order.refresh_from_db()
        self.assertEqual(order.payment_status, 'cod_pending')
        deliv_notif = Notification.objects.get(user=self.farmer1, title__startswith='Delivery Confirmed')
        self.assertTrue(deliv_notif.data['cod_collection_pending'])

        # Farmer1 confirms partial COD -> Buyer gets partial COD collection alert
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                OrderService.confirm_cod_collection(order.id, self.farmer1)
        self.assertTrue(
            Notification.objects.filter(user=self.buyer, title__startswith='Partial COD Collection').exists()
        )

        # Admin confirms remaining COD -> Buyer gets full COD confirmed AND Farmer2 gets Admin alert (Admin gets 0 push)
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                OrderService.confirm_cod_collection(order.id, self.admin, item_ids=[item2.id])
        self.assertTrue(
            Notification.objects.filter(user=self.buyer, title__startswith='COD Payment Confirmed').exists()
        )
        self.assertTrue(
            Notification.objects.filter(user=self.farmer2, title__startswith='Admin Confirmed COD Collection').exists()
        )
        self.assertEqual(NotificationDelivery.objects.filter(notification__user=self.admin).count(), 0)

    @patch('services.payment_service.SandboxPaymentAdapter.refund_payment')
    def test_failed_refund_alerts_buyer_and_admin_web_only_then_retry_succeeds(self, mock_refund):
        mock_refund.side_effect = [
            PaymentGatewayError('Gateway down'),
            {'provider_refund_id': 'rfnd_ok_1'},
        ]

        cart = Cart.objects.create(buyer=self.buyer)
        CartItem.objects.create(cart=cart, product=self.p1, quantity=2, is_prebooking=False)
        client = APIClient()
        client.force_authenticate(user=self.buyer)
        resp = client.post(
            '/api/orders/orders/',
            {'delivery_address': 'Addr 3', 'payment_method': 'online'},
            format='json',
        )
        order_id = resp.data['id']
        prov_id = resp.data['payment_session']['provider_order_id']
        client.post('/api/orders/payments/sandbox/complete/', {'provider_order_id': prov_id, 'outcome': 'success'}, format='json')

        # Cancel triggers failed refund -> Buyer + Admin notified, 0 Delivery rows for Admin
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                OrderService.cancel_order(order_id, self.buyer)

        self.assertTrue(
            Notification.objects.filter(user=self.buyer, notification_type='refund_update', title__startswith='Refund Delayed').exists()
        )
        admin_notif = Notification.objects.get(user=self.admin, notification_type='refund_update')
        self.assertIn('Retry Needed', admin_notif.title)
        self.assertEqual(NotificationDelivery.objects.filter(notification=admin_notif).count(), 0)

        # Admin retries refund -> Buyer notified of refund processed
        refund = Refund.objects.get(order_id=order_id)
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                PaymentService.retry_failed_refund(refund.id, self.admin)
        self.assertTrue(
            Notification.objects.filter(user=self.buyer, notification_type='refund_update', title__startswith='Refund Processed').exists()
        )

    def test_prebooking_checkout_suppresses_duplicate_reservation_alert_and_waitlist_stages_deliveries(self):
        crop = CropGrowth.objects.create(
            farmer=self.farmer1,
            product=self.p1,
            sowing_date=date.today() - timedelta(days=10),
            expected_harvest_date=date.today() + timedelta(days=20),
            expected_quantity=Decimal('20.00'),
            available_quantity=Decimal('10.00'),
            stage='VEGETATIVE',
        )
        cart = Cart.objects.create(buyer=self.buyer)
        CartItem.objects.create(cart=cart, product=self.p1, quantity=3, is_prebooking=True, crop_growth=crop)

        client = APIClient()
        client.force_authenticate(user=self.buyer)
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                resp = client.post(
                    '/api/orders/orders/',
                    {'delivery_address': 'Addr 4', 'payment_method': 'cod'},
                    format='json',
                )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        # Farmer should only receive COD order notification, NOT duplicate New Pre-Booking Request
        self.assertEqual(
            Notification.objects.filter(user=self.farmer1, title='New Pre-Booking Request').count(),
            0,
        )
        self.assertEqual(
            Notification.objects.filter(user=self.farmer1, notification_type='order_update').count(),
            1,
        )

        # Waitlist bulk notification creates per-device NotificationDelivery with kind='waitlist'
        Waitlist.objects.create(crop_growth=crop, buyer=self.buyer, quantity=Decimal('2.00'))
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                count = notify_waitlist_for_crop(crop.pk)
        self.assertEqual(count, 1)
        wl_notif = Notification.objects.get(user=self.buyer, notification_type='buyer_alert')
        self.assertEqual(wl_notif.data.get('kind'), 'waitlist')
        self.assertEqual(NotificationDelivery.objects.filter(notification=wl_notif).count(), 1)


class AuditRemediationRegressionTests(TestCase):
    """Regression coverage for H-01, M-01, M-02, L-01, and L-02 audit fixes."""

    def setUp(self):
        self.buyer = User.objects.create_user(
            username='rem_buyer',
            email='rem_buyer@example.com',
            password='Password123!',
            first_name='Rem',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.farmer = User.objects.create_user(
            username='rem_farmer',
            email='rem_farmer@example.com',
            password='Password123!',
            first_name='Rem',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.cat = Category.objects.create(name='Pulses', slug='pulses')
        self.product = Product.objects.create(
            farmer=self.farmer,
            category=self.cat,
            name='Toor Dal',
            description='Organic dal',
            price=Decimal('140.00'),
            unit='kg',
            stock_quantity=25,
            is_available=True,
        )
        self.crop = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.product,
            sowing_date=date.today() - timedelta(days=12),
            expected_harvest_date=date.today() + timedelta(days=25),
            expected_quantity=Decimal('30.00'),
            available_quantity=Decimal('15.00'),
            stage='GROWING',
        )

    @patch('notifications.tasks._post_expo_json')
    def test_h01_token_reassignment_cancels_old_owner_pending_and_retryable_deliveries(self, mock_post):
        shared_tok = 'ExponentPushToken[sharedAuditDevice01]'
        client = APIClient()

        # User A (Farmer) registers shared device
        client.force_authenticate(user=self.farmer)
        reg_a = client.post(
            '/api/notifications/push-tokens/',
            {'token': shared_tok, 'platform': 'android', 'device_id': 'shared-phone'},
            format='json',
        )
        self.assertEqual(reg_a.status_code, status.HTTP_201_CREATED)

        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                n_pending = NotificationService.notify_user(
                    user=self.farmer,
                    notification_type='order_update',
                    title='Farmer Pending Secret',
                    message='Sensitive farmer alert 1',
                )
                n_retry = NotificationService.notify_user(
                    user=self.farmer,
                    notification_type='order_update',
                    title='Farmer Retry Secret',
                    message='Sensitive farmer alert 2',
                )

        d_pending = NotificationDelivery.objects.get(notification=n_pending)
        d_retry = NotificationDelivery.objects.get(notification=n_retry)
        d_retry.status = NotificationDelivery.STATUS_FAILED_RETRYABLE
        d_retry.save(update_fields=['status'])

        # User B (Buyer) signs into same shared device -> token reassigned atomically
        client.force_authenticate(user=self.buyer)
        reg_b = client.post(
            '/api/notifications/push-tokens/',
            {'token': shared_tok, 'platform': 'android', 'device_id': 'shared-phone'},
            format='json',
        )
        self.assertEqual(reg_b.status_code, status.HTTP_200_OK)

        # Original Farmer notifications preserved in-app, but both deliveries permanently cancelled
        self.assertTrue(Notification.objects.filter(pk=n_pending.pk).exists())
        self.assertTrue(Notification.objects.filter(pk=n_retry.pk).exists())
        d_pending.refresh_from_db()
        d_retry.refresh_from_db()
        self.assertEqual(d_pending.status, NotificationDelivery.STATUS_FAILED_PERMANENT)
        self.assertEqual(d_pending.last_error_code, 'DeviceReassigned')
        self.assertEqual(d_retry.status, NotificationDelivery.STATUS_FAILED_PERMANENT)
        self.assertEqual(d_retry.last_error_code, 'DeviceReassigned')

        # Neither delivery task nor recovery sweeper will send User A's notifications
        mock_post.return_value = {'data': [{'status': 'ok', 'id': 'buyer-ticket-1'}]}
        deliver_pending_push_notifications.run([d_pending.id, d_retry.id])
        recover_pending_push_deliveries.run()
        mock_post.assert_not_called()

        # User B receives their own new notifications on the reassigned token cleanly
        with self.captureOnCommitCallbacks(execute=True):
            n_buyer = NotificationService.notify_user(
                user=self.buyer,
                notification_type='order_update',
                title='Buyer Order Ready',
                message='Only for User B',
            )
        d_buyer = NotificationDelivery.objects.get(notification=n_buyer)
        self.assertEqual(d_buyer.status, NotificationDelivery.STATUS_SUBMITTED)
        self.assertEqual(mock_post.call_count, 1)
        self.assertEqual(mock_post.call_args[0][1][0]['title'], 'Buyer Order Ready')

    @patch('notifications.tasks._post_expo_json')
    def test_h01_defense_in_depth_ownership_filter_and_submitted_receipt_isolation(self, mock_post):
        token_row = PushDeviceToken.objects.create(
            user=self.buyer,
            token='ExponentPushToken[reassignedRaceTok]',
            platform='android',
            is_active=True,
        )
        # Simulate mismatched deliveries created before concurrent reassignment
        farmer_notif_pending = Notification.objects.create(
            user=self.farmer,
            notification_type='order_update',
            title='Leaked Pending',
            message='Must never send',
        )
        d_mismatch = NotificationDelivery.objects.create(
            notification=farmer_notif_pending,
            device_token=token_row,
            status=NotificationDelivery.STATUS_PENDING,
        )
        farmer_notif_submitted = Notification.objects.create(
            user=self.farmer,
            notification_type='order_update',
            title='Already Submitted Old',
            message='Submitted prior to switch',
        )
        d_submitted = NotificationDelivery.objects.create(
            notification=farmer_notif_submitted,
            device_token=token_row,
            status=NotificationDelivery.STATUS_SUBMITTED,
            expo_ticket_id='old-owner-ticket',
            submitted_at=timezone.now() - timedelta(minutes=20),
        )

        # Defense-in-depth skips sending mismatched pending row and recovery marks it DeviceReassigned
        deliver_pending_push_notifications.run([d_mismatch.id])
        mock_post.assert_not_called()
        recover_pending_push_deliveries.run()
        d_mismatch.refresh_from_db()
        self.assertEqual(d_mismatch.status, NotificationDelivery.STATUS_FAILED_PERMANENT)
        self.assertEqual(d_mismatch.last_error_code, 'DeviceReassigned')

        # Receipt check on old owner's ticket must NOT deactivate new owner's active PushDeviceToken
        mock_post.return_value = {
            'data': {
                'old-owner-ticket': {
                    'status': 'error',
                    'message': 'Old registration gone',
                    'details': {'error': 'DeviceNotRegistered'},
                }
            }
        }
        check_expo_push_receipts.run([d_submitted.id])
        d_submitted.refresh_from_db()
        token_row.refresh_from_db()
        self.assertEqual(d_submitted.status, NotificationDelivery.STATUS_FAILED_PERMANENT)
        self.assertTrue(token_row.is_active)

    def test_m01_unpaid_online_and_upi_cancellations_emit_zero_farmer_alerts(self):
        client = APIClient()
        client.force_authenticate(user=self.buyer)

        # 1. Unpaid online order full cancel -> zero Farmer notifications
        cart = Cart.objects.create(buyer=self.buyer)
        CartItem.objects.create(cart=cart, product=self.product, quantity=2, is_prebooking=False)
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                resp_online = client.post(
                    '/api/orders/orders/',
                    {'delivery_address': 'Addr Online', 'payment_method': 'online'},
                    format='json',
                )
        self.assertEqual(resp_online.status_code, status.HTTP_201_CREATED)
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                cancel_online = client.patch(f"/api/orders/orders/{resp_online.data['id']}/cancel/")
        self.assertEqual(cancel_online.status_code, status.HTTP_200_OK)
        self.assertEqual(Notification.objects.filter(user=self.farmer).count(), 0)

        # 2. Unpaid UPI pre-book order -> item cancel AND reservation cancel -> zero Farmer alerts
        CartItem.objects.create(
            cart=cart,
            product=self.product,
            quantity=2,
            is_prebooking=True,
            crop_growth=self.crop,
        )
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                resp_upi = client.post(
                    '/api/orders/orders/',
                    {'delivery_address': 'Addr UPI', 'payment_method': 'upi'},
                    format='json',
                )
        self.assertEqual(resp_upi.status_code, status.HTTP_201_CREATED)
        upi_order = Order.objects.get(pk=resp_upi.data['id'])
        res_id = upi_order.crop_reservations.first().id
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                res_cancel = client.post(f'/api/crops/reservations/{res_id}/cancel/')
        self.assertEqual(res_cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(Notification.objects.filter(user=self.farmer).count(), 0)

        # 3. Paid online order cancel -> Farmer DOES receive 1 cancellation alert
        CartItem.objects.create(cart=cart, product=self.product, quantity=1, is_prebooking=False)
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                resp_paid = client.post(
                    '/api/orders/orders/',
                    {'delivery_address': 'Addr Paid', 'payment_method': 'online'},
                    format='json',
                )
                prov_id = resp_paid.data['payment_session']['provider_order_id']
                client.post(
                    '/api/orders/payments/sandbox/complete/',
                    {'provider_order_id': prov_id, 'outcome': 'success'},
                    format='json',
                )
                client.patch(f"/api/orders/orders/{resp_paid.data['id']}/cancel/")
        self.assertEqual(
            Notification.objects.filter(user=self.farmer, title__startswith='Order Cancelled').count(),
            1,
        )

        # 4. COD pre-book cancellation via reservation cancel -> Farmer gets 1 placed + 1 cancel (no duplicate)
        Notification.objects.filter(user=self.farmer).delete()
        CartItem.objects.create(
            cart=cart,
            product=self.product,
            quantity=1,
            is_prebooking=True,
            crop_growth=self.crop,
        )
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                resp_cod = client.post(
                    '/api/orders/orders/',
                    {'delivery_address': 'Addr COD', 'payment_method': 'cod'},
                    format='json',
                )
                cod_order = Order.objects.get(pk=resp_cod.data['id'])
                cod_res_id = cod_order.crop_reservations.first().id
                client.post(f'/api/crops/reservations/{cod_res_id}/cancel/')
        self.assertEqual(Notification.objects.filter(user=self.farmer, title__startswith='New COD Order').count(), 1)
        self.assertEqual(
            Notification.objects.filter(user=self.farmer, title__startswith='Pre-Booking Cancelled').count(),
            1,
        )
        self.assertEqual(Notification.objects.filter(user=self.farmer).count(), 2)

    def test_l01_logout_deactivates_own_push_token_even_on_invalid_or_blacklisted_refresh(self):
        buyer_tok = 'ExponentPushToken[buyerLogoutTok1]'
        farmer_tok = 'ExponentPushToken[farmerLogoutTok1]'
        PushDeviceToken.objects.create(user=self.buyer, token=buyer_tok, platform='android', is_active=True)
        PushDeviceToken.objects.create(user=self.farmer, token=farmer_tok, platform='ios', is_active=True)

        client = APIClient()
        # Cross-user protection: Farmer cannot deactivate Buyer's push_token via LogoutView
        client.force_authenticate(user=self.farmer)
        farmer_pair = get_tokens_for_user(self.farmer)
        r_cross = client.post(
            '/api/accounts/logout/',
            {'refresh': farmer_pair['refresh'], 'push_token': buyer_tok},
            format='json',
        )
        self.assertEqual(r_cross.status_code, status.HTTP_200_OK)
        self.assertTrue(PushDeviceToken.objects.get(token=buyer_tok).is_active)

        # Invalid refresh token still returns 400 BUT deactivates Buyer's own push_token
        client.force_authenticate(user=self.buyer)
        r_invalid = client.post(
            '/api/accounts/logout/',
            {'refresh': 'not-a-valid-refresh-token', 'push_token': buyer_tok},
            format='json',
        )
        self.assertEqual(r_invalid.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(PushDeviceToken.objects.get(token=buyer_tok).is_active)

        # Already-blacklisted refresh token still deactivates reactivated push_token
        PushDeviceToken.objects.filter(token=buyer_tok).update(is_active=True)
        buyer_pair = get_tokens_for_user(self.buyer)
        client.post('/api/accounts/logout/', {'refresh': buyer_pair['refresh']}, format='json')
        r_reused = client.post(
            '/api/accounts/logout/',
            {'refresh': buyer_pair['refresh'], 'push_token': buyer_tok},
            format='json',
        )
        self.assertEqual(r_reused.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(PushDeviceToken.objects.get(token=buyer_tok).is_active)

    @patch('notifications.tasks._post_expo_json')
    def test_l02_missing_and_empty_expo_ticket_id_retry_safely_without_stranding(self, mock_post):
        tok1 = PushDeviceToken.objects.create(
            user=self.buyer, token='ExponentPushToken[missingIdDev1]', platform='android', is_active=True
        )
        tok2 = PushDeviceToken.objects.create(
            user=self.buyer, token='ExponentPushToken[emptyIdDev2]', platform='ios', is_active=True
        )
        tok3 = PushDeviceToken.objects.create(
            user=self.buyer, token='ExponentPushToken[validIdDev3]', platform='android', is_active=True
        )

        mock_post.side_effect = [
            {
                'data': [
                    {'status': 'ok'},
                    {'status': 'ok', 'id': '   '},
                    {'status': 'ok', 'id': 'valid-ticket-3'},
                ]
            },
            {
                'data': [
                    {'status': 'ok', 'id': 'recovered-ticket-1'},
                    {'status': 'ok', 'id': 'recovered-ticket-2'},
                ]
            },
        ]

        with self.captureOnCommitCallbacks(execute=True):
            notif = NotificationService.notify_user(
                user=self.buyer,
                notification_type='order_update',
                title='Ticket Guard Test',
                message='Check ticket ids',
            )

        d1 = NotificationDelivery.objects.get(notification=notif, device_token=tok1)
        d2 = NotificationDelivery.objects.get(notification=notif, device_token=tok2)
        d3 = NotificationDelivery.objects.get(notification=notif, device_token=tok3)
        self.assertEqual(d1.status, NotificationDelivery.STATUS_FAILED_RETRYABLE)
        self.assertEqual(d1.last_error_code, 'MissingTicketId')
        self.assertEqual(d2.status, NotificationDelivery.STATUS_FAILED_RETRYABLE)
        self.assertEqual(d2.last_error_code, 'MissingTicketId')
        self.assertEqual(d3.status, NotificationDelivery.STATUS_SUBMITTED)
        self.assertEqual(d3.expo_ticket_id, 'valid-ticket-3')

        # Retry succeeds only for d1 and d2
        NotificationDelivery.objects.filter(pk__in=[d1.pk, d2.pk]).update(
            next_attempt_at=timezone.now() - timedelta(seconds=5)
        )
        deliver_pending_push_notifications.run([d1.pk, d2.pk, d3.pk])
        d1.refresh_from_db()
        d2.refresh_from_db()
        self.assertEqual(d1.status, NotificationDelivery.STATUS_SUBMITTED)
        self.assertEqual(d2.status, NotificationDelivery.STATUS_SUBMITTED)
        self.assertEqual(len(mock_post.call_args_list[1][0][1]), 2)

        # Receipt cleanup marks any legacy/stranded empty-ticket submitted rows >24h as receipt_expired
        d1.expo_ticket_id = ''
        d1.submitted_at = timezone.now() - timedelta(hours=25)
        d1.save(update_fields=['expo_ticket_id', 'submitted_at'])
        check_expo_push_receipts.run([d1.pk])
        d1.refresh_from_db()
        self.assertEqual(d1.status, NotificationDelivery.STATUS_RECEIPT_EXPIRED)
        self.assertEqual(d1.last_error_code, 'MissingTicketId')

    def test_m02_production_disallows_missing_or_wildcard_allowed_hosts(self):
        import os
        import subprocess
        import sys
        from django.conf import settings as dj_settings

        backend_dir = str(dj_settings.BASE_DIR)

        base_env = os.environ.copy()
        base_env['DEBUG'] = 'False'
        base_env['SECRET_KEY'] = 'farmket-test-production-secret-key-' + ('x' * 40)

        # Wildcard ALLOWED_HOSTS in production must fail loudly with ImproperlyConfigured
        env_wildcard = {**base_env, 'ALLOWED_HOSTS': '*'}
        res_wild = subprocess.run(
            [sys.executable, '-c', 'import farmket.settings'],
            cwd=backend_dir,
            env=env_wildcard,
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(res_wild.returncode, 0)
        self.assertIn('ImproperlyConfigured', res_wild.stderr)

        # Explicit ALLOWED_HOSTS in production boots settings cleanly
        env_valid = {**base_env, 'ALLOWED_HOSTS': 'api.farmket.example'}
        res_valid = subprocess.run(
            [sys.executable, '-c', 'import farmket.settings; print(farmket.settings.ALLOWED_HOSTS)'],
            cwd=backend_dir,
            env=env_valid,
            capture_output=True,
            text=True,
        )
        self.assertEqual(res_valid.returncode, 0)
        self.assertIn('api.farmket.example', res_valid.stdout)


@override_settings(CHANNEL_LAYERS=IN_MEMORY_CHANNEL_LAYER)
class ConcurrentTokenReassignmentTests(TransactionTestCase):
    def setUp(self):
        self.farmer = User.objects.create_user(
            username='conc_farmer',
            email='conc_farmer@example.com',
            password='Password123!',
            first_name='Conc',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='conc_buyer',
            email='conc_buyer@example.com',
            password='Password123!',
            first_name='Conc',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )

    def test_h01_concurrent_token_registration_preserves_single_owner_and_cancels_old_deliveries(self):
        import threading
        from django.db import connections

        shared_token = 'ExponentPushToken[concurrentRace99]'
        PushDeviceToken.objects.create(
            user=self.farmer, token=shared_token, platform='android', is_active=True
        )
        with patch('services.notification_service._safe_enqueue_push'):
            notif_farmer = NotificationService.notify_user(
                user=self.farmer,
                notification_type='order_update',
                title='Farmer Concurrent',
                message='Pending before switch',
            )
        d_farmer = NotificationDelivery.objects.get(notification=notif_farmer)

        errors = []
        statuses = []

        def register_for(u):
            try:
                client = APIClient()
                client.force_authenticate(user=u)
                resp = client.post(
                    '/api/notifications/push-tokens/',
                    {'token': shared_token, 'platform': 'android'},
                    format='json',
                )
                statuses.append((u.id, resp.status_code))
            except Exception as exc:
                errors.append(exc)
            finally:
                connections.close_all()

        t1 = threading.Thread(target=register_for, args=(self.buyer,))
        t2 = threading.Thread(target=register_for, args=(self.buyer,))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        self.assertEqual(errors, [])
        self.assertEqual(len(statuses), 2)
        self.assertTrue(all(code in (200, 201) for _, code in statuses))
        self.assertEqual(PushDeviceToken.objects.filter(token=shared_token).count(), 1)
        self.assertEqual(PushDeviceToken.objects.get(token=shared_token).user_id, self.buyer.id)
        d_farmer.refresh_from_db()
        self.assertEqual(d_farmer.status, NotificationDelivery.STATUS_FAILED_PERMANENT)
        self.assertEqual(d_farmer.last_error_code, 'DeviceReassigned')


class RetentionPreferencesAndCartReminderTests(TestCase):
    """P7-RET-01 tests: UserNotificationPreference API & idempotent abandoned-cart nudges."""

    def setUp(self):
        self.client = APIClient()
        self.buyer = User.objects.create_user(
            username='pref_buyer', email='pref_b@test.com', password='Password123!', user_type='buyer'
        )
        self.farmer = User.objects.create_user(
            username='pref_farmer', email='pref_f@test.com', password='Password123!', user_type='farmer'
        )
        from products.models import Category, Product
        from orders.models import Cart, CartItem

        cat = Category.objects.create(name='Cart Veg', slug='cart-veg', is_active=True)
        prod = Product.objects.create(
            farmer=self.farmer, category=cat, name='Carrots', description='Fresh', price=Decimal('30.00'), stock_quantity=20
        )
        cart = Cart.objects.create(buyer=self.buyer)
        ci = CartItem.objects.create(cart=cart, product=prod, quantity=2, is_prebooking=False)
        CartItem.objects.filter(pk=ci.pk).update(added_at=timezone.now() - timedelta(hours=30))

    def test_notification_preferences_and_idempotent_cart_reminders(self):
        from notifications.tasks import send_abandoned_cart_reminders

        self.client.force_authenticate(user=self.buyer)
        pref_res = self.client.get('/api/notifications/preferences/')
        self.assertEqual(pref_res.status_code, status.HTTP_200_OK)
        self.assertTrue(pref_res.data['cart_reminders'])

        # First run creates 1 reminder; repeat same IST day dedupes cleanly
        with patch('services.notification_service._safe_enqueue_push'):
            with self.captureOnCommitCallbacks(execute=True):
                first = send_abandoned_cart_reminders()
                second = send_abandoned_cart_reminders()
        self.assertEqual(first, 1)
        self.assertEqual(second, 0)
        self.assertEqual(
            Notification.objects.filter(user=self.buyer, data__kind='cart_reminder').count(),
            1,
        )

        # Updating preference persists
        patch_res = self.client.patch(
            '/api/notifications/preferences/',
            {'followed_farm_updates': False, 'cart_reminders': False},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertFalse(patch_res.data['followed_farm_updates'])
        self.assertFalse(patch_res.data['cart_reminders'])

