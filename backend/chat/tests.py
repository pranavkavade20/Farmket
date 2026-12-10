from asgiref.sync import async_to_sync
from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.test import TransactionTestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from accounts.services import get_tokens_for_user, invalidate_user_sessions
from chat.middleware import JWTAuthMiddleware
from chat.models import Conversation, Message, MessageReaction, TypingStatus
from chat.routing import websocket_urlpatterns

User = get_user_model()

IN_MEMORY_CHANNEL_LAYER = {
    'default': {
        'BACKEND': 'channels.layers.InMemoryChannelLayer',
    }
}


def _ws_app():
    return JWTAuthMiddleware(URLRouter(websocket_urlpatterns))


@override_settings(CHANNEL_LAYERS=IN_MEMORY_CHANNEL_LAYER)
class ChatWebSocketSecurityTests(TransactionTestCase):
    def setUp(self):
        self.farmer = User.objects.create_user(
            username='ws_farmer',
            email='ws_farmer@example.com',
            password='Password123!',
            first_name='WS',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='ws_buyer',
            email='ws_buyer@example.com',
            password='Password123!',
            first_name='WS',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.outsider = User.objects.create_user(
            username='ws_outsider',
            email='ws_outsider@example.com',
            password='Password123!',
            first_name='WS',
            last_name='Outsider',
            user_type='buyer',
            gender='male',
        )

        self.conversation = Conversation.objects.create(is_group=False)
        self.conversation.participants.add(self.farmer, self.buyer)
        self.farmer_msg = Message.objects.create(
            conversation=self.conversation,
            sender=self.farmer,
            message_type='text',
            content='Fresh harvest available',
        )

    def test_ws_rejects_missing_invalid_inactive_and_revoked_tokens(self):
        old_tokens = get_tokens_for_user(self.buyer)
        invalidate_user_sessions(self.buyer)
        farmer_tokens = get_tokens_for_user(self.farmer)
        self.farmer.is_active = False
        self.farmer.save(update_fields=['is_active'])

        async def run():
            app = _ws_app()

            # 1. Missing token
            comm_no_token = WebsocketCommunicator(app, '/ws/chat/global/')
            connected, _ = await comm_no_token.connect()
            self.assertFalse(connected)

            # 2. Invalid token
            comm_bad = WebsocketCommunicator(app, '/ws/chat/global/?token=invalid.jwt.token')
            connected, _ = await comm_bad.connect()
            self.assertFalse(connected)

            # 3. Revoked token_version via invalidate_user_sessions (logout-all)
            comm_revoked = WebsocketCommunicator(
                app,
                f"/ws/chat/global/?token={old_tokens['access']}",
            )
            connected, _ = await comm_revoked.connect()
            self.assertFalse(connected)

            # 4. Inactive user rejected even with fresh token
            comm_inactive = WebsocketCommunicator(
                app,
                '/ws/chat/global/',
                headers=[(b'authorization', f"Bearer {farmer_tokens['access']}".encode())],
            )
            connected, _ = await comm_inactive.connect()
            self.assertFalse(connected)

        async_to_sync(run)()

    def _sync_invalidate(self, user):
        from channels.db import database_sync_to_async
        return database_sync_to_async(invalidate_user_sessions)(user)

    def test_active_ws_connection_closes_when_session_revoked_mid_session(self):
        tokens = get_tokens_for_user(self.buyer)

        async def run():
            app = _ws_app()
            comm = WebsocketCommunicator(app, f"/ws/chat/global/?token={tokens['access']}")
            connected, _ = await comm.connect()
            self.assertTrue(connected)

            # Consume initial user_status broadcast
            initial_evt = await comm.receive_json_from()
            self.assertEqual(initial_evt['type'], 'user_status')

            # Revoke sessions while socket is open
            await self._sync_invalidate(self.buyer)

            # Sending a message must fail and close with 4001 without saving
            await comm.send_json_to({
                'type': 'chat_message',
                'conversation_id': self.conversation.id,
                'message': 'Should not be delivered',
            })
            err_evt = await comm.receive_json_from()
            self.assertEqual(err_evt['type'], 'error')
            self.assertEqual(err_evt['code'], 'token_invalidated')

            close_msg = await comm.receive_output()
            self.assertEqual(close_msg['type'], 'websocket.close')
            self.assertEqual(close_msg['code'], 4001)

        async_to_sync(run)()
        self.assertEqual(Message.objects.filter(conversation=self.conversation).count(), 1)

    def test_non_participant_cannot_send_or_mutate_conversation_via_ws(self):
        outsider_tokens = get_tokens_for_user(self.outsider)
        farmer_tokens = get_tokens_for_user(self.farmer)

        async def run():
            app = _ws_app()

            comm_farmer = WebsocketCommunicator(app, f"/ws/chat/global/?token={farmer_tokens['access']}")
            c_f, _ = await comm_farmer.connect()
            self.assertTrue(c_f)

            comm_out = WebsocketCommunicator(app, f"/ws/chat/global/?token={outsider_tokens['access']}")
            c_o, _ = await comm_out.connect()
            self.assertTrue(c_o)

            # Drain presence events
            await comm_farmer.receive_json_from()  # farmer online
            await comm_farmer.receive_json_from()  # outsider online
            await comm_out.receive_json_from()     # outsider online

            actions = [
                {'type': 'chat_message', 'conversation_id': self.conversation.id, 'message': 'Injected'},
                {'type': 'typing_status', 'conversation_id': self.conversation.id, 'is_typing': True},
                {'type': 'message_read', 'conversation_id': self.conversation.id, 'message_id': self.farmer_msg.id},
                {'type': 'message_reaction', 'conversation_id': self.conversation.id, 'message_id': self.farmer_msg.id, 'reaction': '👍'},
                {'type': 'edit_message', 'conversation_id': self.conversation.id, 'message_id': self.farmer_msg.id, 'content': 'Tampered'},
                {'type': 'delete_message', 'conversation_id': self.conversation.id, 'message_id': self.farmer_msg.id, 'delete_for_everyone': True},
            ]

            for payload in actions:
                await comm_out.send_json_to(payload)
                resp = await comm_out.receive_json_from()
                self.assertEqual(resp['type'], 'error')
                self.assertEqual(resp['code'], 'forbidden')

            # Farmer must have received zero events from outsider's blocked actions
            self.assertTrue(await comm_farmer.receive_nothing())

            await comm_out.disconnect()
            await comm_farmer.disconnect()

        async_to_sync(run)()
        self.farmer_msg.refresh_from_db()
        self.assertEqual(self.farmer_msg.content, 'Fresh harvest available')
        self.assertFalse(self.farmer_msg.is_read)
        self.assertFalse(self.farmer_msg.is_deleted)
        self.assertEqual(Message.objects.filter(conversation=self.conversation).count(), 1)
        self.assertEqual(MessageReaction.objects.count(), 0)
        self.assertEqual(TypingStatus.objects.count(), 0)

    def test_participant_chat_flow_and_sender_only_edit_delete(self):
        farmer_tokens = get_tokens_for_user(self.farmer)
        buyer_tokens = get_tokens_for_user(self.buyer)

        async def run():
            app = _ws_app()

            comm_farmer = WebsocketCommunicator(app, f"/ws/chat/global/?token={farmer_tokens['access']}")
            comm_buyer = WebsocketCommunicator(app, f"/ws/chat/global/?token={buyer_tokens['access']}")
            self.assertTrue((await comm_farmer.connect())[0])
            self.assertTrue((await comm_buyer.connect())[0])

            # Drain presence broadcasts
            await comm_farmer.receive_json_from()
            await comm_farmer.receive_json_from()
            await comm_buyer.receive_json_from()

            # Malformed JSON returns invalid_payload without disconnecting
            await comm_buyer.send_to(text_data='not-valid-json')
            bad_json_resp = await comm_buyer.receive_json_from()
            self.assertEqual(bad_json_resp['code'], 'invalid_payload')

            # Buyer cannot edit or delete farmer's message
            await comm_buyer.send_json_to({
                'type': 'edit_message',
                'conversation_id': self.conversation.id,
                'message_id': self.farmer_msg.id,
                'content': 'Buyer overwrite attempt',
            })
            edit_err = await comm_buyer.receive_json_from()
            self.assertEqual(edit_err['code'], 'forbidden')

            await comm_buyer.send_json_to({
                'type': 'delete_message',
                'conversation_id': self.conversation.id,
                'message_id': self.farmer_msg.id,
                'delete_for_everyone': True,
            })
            del_err = await comm_buyer.receive_json_from()
            self.assertEqual(del_err['code'], 'forbidden')

            # Invalid reaction emoji is rejected cleanly
            await comm_buyer.send_json_to({
                'type': 'message_reaction',
                'conversation_id': self.conversation.id,
                'message_id': self.farmer_msg.id,
                'reaction': '🌾',
            })
            react_err = await comm_buyer.receive_json_from()
            self.assertEqual(react_err['code'], 'invalid_reaction')

            # Valid chat message from buyer is saved and broadcast to both participants
            await comm_buyer.send_json_to({
                'type': 'chat_message',
                'conversation_id': self.conversation.id,
                'message': 'Please reserve 5kg',
            })
            evt_farmer = await comm_farmer.receive_json_from()
            evt_buyer = await comm_buyer.receive_json_from()
            self.assertEqual(evt_farmer['type'], 'chat_message')
            self.assertEqual(evt_farmer['message']['content'], 'Please reserve 5kg')
            self.assertEqual(evt_buyer['type'], 'chat_message')

            await comm_buyer.disconnect()
            await comm_farmer.disconnect()

        async_to_sync(run)()
        self.farmer_msg.refresh_from_db()
        self.assertEqual(self.farmer_msg.content, 'Fresh harvest available')
        self.assertFalse(self.farmer_msg.is_deleted)

    def test_rest_message_and_reaction_create_enforce_membership(self):
        client = APIClient()
        client.force_authenticate(user=self.outsider)

        res_msg = client.post(
            '/api/chat/messages/',
            {'conversation': self.conversation.id, 'content': 'REST inject'},
        )
        self.assertEqual(res_msg.status_code, status.HTTP_403_FORBIDDEN)

        res_react = client.post(
            '/api/chat/reactions/',
            {'message': self.farmer_msg.id, 'reaction': '👍'},
        )
        self.assertEqual(res_react.status_code, status.HTTP_403_FORBIDDEN)
