import json
import logging

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.contrib.auth import get_user_model

logger = logging.getLogger(__name__)
User = get_user_model()


class NotificationConsumer(AsyncWebsocketConsumer):
    """
    Isolated, read-only per-user WebSocket notification stream (/ws/notifications/).
    Supports Buyer, Farmer, and Web Admin sessions using JWTAuthMiddleware.
    """

    async def connect(self):
        self.user = self.scope.get('user')
        self.token_version = self.scope.get('token_version')
        self.notification_group_name = None

        if (
            not self.user
            or not self.user.is_authenticated
            or not getattr(self.user, 'is_active', False)
        ):
            logger.warning("Notification WS auth failed on connect: closing connection")
            await self.close(code=4001)
            return

        if not await self._is_session_valid():
            logger.warning("Notification WS rejected revoked/stale session for user=%s", self.user.id)
            await self.close(code=4001)
            return

        # Group strictly derived from authenticated user ID; client-supplied IDs are never used.
        self.notification_group_name = f'notifications_user_{self.user.id}'
        await self.channel_layer.group_add(self.notification_group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if self.notification_group_name:
            await self.channel_layer.group_discard(self.notification_group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        if not text_data:
            return

        try:
            payload = json.loads(text_data)
        except (ValueError, TypeError):
            await self.send(text_data=json.dumps({'type': 'error', 'code': 'invalid_json'}))
            return

        if not isinstance(payload, dict):
            await self.send(text_data=json.dumps({'type': 'error', 'code': 'invalid_payload'}))
            return

        if not await self._is_session_valid():
            await self.close(code=4001)
            return

        msg_type = payload.get('type')
        if msg_type == 'ping':
            await self.send(text_data=json.dumps({'type': 'pong'}))
            return

        # Reject all client-side state mutation attempts (mark_read stays owner-scoped REST).
        await self.send(
            text_data=json.dumps(
                {
                    'type': 'error',
                    'code': 'unsupported_action',
                    'detail': 'Notifications WebSocket is read-only. Use REST endpoints to update read state.',
                }
            )
        )

    async def notification_event(self, event):
        if not await self._is_session_valid():
            await self.close(code=4001)
            return

        outbound = {
            'type': event.get('event', 'notification.created'),
            'unread_count': event.get('unread_count', 0),
        }
        if 'notification' in event:
            outbound['notification'] = event['notification']
        if 'notification_id' in event and event['notification_id'] is not None:
            outbound['notification_id'] = event['notification_id']
        await self.send(text_data=json.dumps(outbound))

    async def auth_force_disconnect(self, event):
        try:
            await self.send(
                text_data=json.dumps(
                    {
                        'type': 'auth.force_disconnect',
                        'reason': event.get('reason', 'session_revoked'),
                    }
                )
            )
        except Exception:
            pass
        await self.close(code=4001)

    @database_sync_to_async
    def _is_session_valid(self) -> bool:
        if not self.user or not getattr(self.user, 'id', None):
            return False
        if self.token_version is None:
            return False
        user_state = (
            User.objects.filter(pk=self.user.id)
            .values('is_active', 'token_version')
            .first()
        )
        if not user_state or not user_state['is_active']:
            return False
        return int(user_state['token_version']) == int(self.token_version)
