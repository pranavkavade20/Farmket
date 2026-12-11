import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model
from django.utils import timezone
from django.core.cache import cache
from .models import Conversation, Message, MessageReceipt, TypingStatus, MessageReaction

logger = logging.getLogger(__name__)
User = get_user_model()
VALID_REACTIONS = {choice[0] for choice in MessageReaction.REACTION_CHOICES}


class GlobalChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.user = self.scope['user']
        self.token_version = self.scope.get('token_version')

        if not self.user.is_authenticated or not getattr(self.user, 'is_active', False):
            logger.warning("WS Auth failed on connect: closing connection")
            await self.close(code=4001)
            return

        self.user_group_name = f'user_{self.user.id}'

        # Join personal user group
        await self.channel_layer.group_add(
            self.user_group_name,
            self.channel_name
        )
        # Join global presence group
        await self.channel_layer.group_add(
            'global_presence',
            self.channel_name
        )

        await self.accept()

        # Track online status in cache for API
        await cache.aset(f"user_online_{self.user.id}", True, timeout=86400)

        # Send online status to everyone
        await self.channel_layer.group_send(
            'global_presence',
            {
                'type': 'user_status',
                'user_id': self.user.id,
                'username': self.user.username,
                'status': 'online'
            }
        )

    async def disconnect(self, close_code):
        if (
            hasattr(self, 'user')
            and self.user.is_authenticated
            and hasattr(self, 'user_group_name')
        ):
            # Remove from cache
            await cache.adelete(f"user_online_{self.user.id}")

            # Send offline status
            await self.channel_layer.group_send(
                'global_presence',
                {
                    'type': 'user_status',
                    'user_id': self.user.id,
                    'username': self.user.username,
                    'status': 'offline'
                }
            )

            # Leave groups
            await self.channel_layer.group_discard(
                self.user_group_name,
                self.channel_name
            )
            await self.channel_layer.group_discard(
                'global_presence',
                self.channel_name
            )

    async def _send_error(self, code: str, detail: str):
        await self.send(text_data=json.dumps({
            'type': 'error',
            'code': code,
            'detail': detail,
        }))

    async def _require_participant(self, conversation_id) -> bool:
        if not conversation_id:
            return False
        if not await self.is_conversation_participant(conversation_id):
            await self._send_error(
                'forbidden',
                'You are not a participant in this conversation.',
            )
            return False
        return True

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except (json.JSONDecodeError, TypeError):
            await self._send_error('invalid_payload', 'Malformed JSON payload.')
            return

        if not isinstance(data, dict):
            await self._send_error('invalid_payload', 'Expected a JSON object.')
            return

        if not await self.is_session_valid():
            await self._send_error(
                'token_invalidated',
                'Session has been revoked or deactivated. Please log in again.',
            )
            await self.close(code=4001)
            return

        message_type = data.get('type')

        if message_type == 'chat_message':
            await self.handle_chat_message(data)
        elif message_type == 'typing_status':
            await self.handle_typing_status(data)
        elif message_type == 'message_read':
            await self.handle_message_read(data)
        elif message_type == 'message_reaction':
            await self.handle_message_reaction(data)
        elif message_type == 'delete_message':
            await self.handle_delete_message(data)
        elif message_type == 'edit_message':
            await self.handle_edit_message(data)

    async def handle_chat_message(self, data):
        conversation_id = data.get('conversation_id')
        content = data.get('message', '')
        reply_to_id = data.get('reply_to')
        media_type = data.get('media_type', 'text')
        media_data = data.get('media_data')
        location_data = data.get('location')

        if not await self._require_participant(conversation_id):
            return

        if media_data is not None or media_type in ('image', 'video', 'audio', 'document'):
            await self._send_error(
                'media_upload_not_supported',
                'Attachments must be uploaded via /api/chat/messages/upload_media/.',
            )
            return

        # Save message to database
        message = await self.save_message(
            conversation_id=conversation_id,
            content=content,
            media_type=media_type,
            reply_to_id=reply_to_id,
            location_data=location_data
        )
        if not message:
            return

        # Send message to all participants
        participant_ids = await self.get_conversation_participants(conversation_id)
        for p_id in participant_ids:
            await self.channel_layer.group_send(
                f'user_{p_id}',
                {
                    'type': 'chat_message',
                    'message': message,
                    'conversation_id': conversation_id
                }
            )

    async def handle_typing_status(self, data):
        conversation_id = data.get('conversation_id')
        is_typing = bool(data.get('is_typing', False))
        if not await self._require_participant(conversation_id):
            return

        await self.update_typing_status(conversation_id, is_typing)

        participant_ids = await self.get_conversation_participants(conversation_id)
        for p_id in participant_ids:
            await self.channel_layer.group_send(
                f'user_{p_id}',
                {
                    'type': 'typing_status',
                    'conversation_id': conversation_id,
                    'user_id': self.user.id,
                    'username': self.user.username,
                    'is_typing': is_typing
                }
            )

    async def handle_message_read(self, data):
        conversation_id = data.get('conversation_id')
        message_id = data.get('message_id')
        if not message_id or not await self._require_participant(conversation_id):
            return

        updated = await self.mark_message_read(conversation_id, message_id)
        if not updated:
            return

        participant_ids = await self.get_conversation_participants(conversation_id)
        for p_id in participant_ids:
            await self.channel_layer.group_send(
                f'user_{p_id}',
                {
                    'type': 'message_read',
                    'conversation_id': conversation_id,
                    'message_id': message_id,
                    'user_id': self.user.id,
                    'read_at': timezone.now().isoformat()
                }
            )

    async def handle_message_reaction(self, data):
        conversation_id = data.get('conversation_id')
        message_id = data.get('message_id')
        reaction = data.get('reaction')
        if not message_id or not await self._require_participant(conversation_id):
            return

        if reaction not in VALID_REACTIONS:
            await self._send_error('invalid_reaction', 'Unsupported reaction emoji.')
            return

        result = await self.add_reaction(conversation_id, message_id, reaction)
        if not result:
            return

        participant_ids = await self.get_conversation_participants(conversation_id)
        for p_id in participant_ids:
            await self.channel_layer.group_send(
                f'user_{p_id}',
                {
                    'type': 'message_reaction',
                    'conversation_id': conversation_id,
                    'message_id': message_id,
                    'user_id': self.user.id,
                    'username': self.user.username,
                    'reaction': reaction
                }
            )

    async def handle_delete_message(self, data):
        conversation_id = data.get('conversation_id')
        message_id = data.get('message_id')
        delete_for_everyone = bool(data.get('delete_for_everyone', False))
        if not message_id or not await self._require_participant(conversation_id):
            return

        deleted = await self.delete_message(conversation_id, message_id, delete_for_everyone)
        if not deleted:
            await self._send_error('forbidden', 'Cannot delete a message you did not send.')
            return

        participant_ids = await self.get_conversation_participants(conversation_id)
        for p_id in participant_ids:
            await self.channel_layer.group_send(
                f'user_{p_id}',
                {
                    'type': 'message_deleted',
                    'conversation_id': conversation_id,
                    'message_id': message_id,
                    'delete_for_everyone': delete_for_everyone,
                    'user_id': self.user.id
                }
            )

    async def handle_edit_message(self, data):
        conversation_id = data.get('conversation_id')
        message_id = data.get('message_id')
        new_content = data.get('content')
        if not message_id or not isinstance(new_content, str) or not await self._require_participant(conversation_id):
            return

        edited = await self.edit_message(conversation_id, message_id, new_content)
        if not edited.get('success'):
            await self._send_error('forbidden', 'Cannot edit a message you did not send.')
            return

        participant_ids = await self.get_conversation_participants(conversation_id)
        for p_id in participant_ids:
            await self.channel_layer.group_send(
                f'user_{p_id}',
                {
                    'type': 'message_edited',
                    'conversation_id': conversation_id,
                    'message_id': message_id,
                    'content': new_content,
                    'user_id': self.user.id
                }
            )
    
    # WebSocket event handlers
    async def chat_message(self, event):
        await self.send(text_data=json.dumps({
            'type': 'chat_message',
            'conversation_id': event.get('conversation_id'),
            'message': event['message']
        }))
    
    async def typing_status(self, event):
        if event['user_id'] != self.user.id:
            await self.send(text_data=json.dumps({
                'type': 'typing_status',
                'conversation_id': event['conversation_id'],
                'user_id': event['user_id'],
                'username': event['username'],
                'is_typing': event['is_typing']
            }))
    
    async def message_read(self, event):
        await self.send(text_data=json.dumps({
            'type': 'message_read',
            'conversation_id': event['conversation_id'],
            'message_id': event['message_id'],
            'user_id': event['user_id'],
            'read_at': event['read_at']
        }))
    
    async def message_reaction(self, event):
        await self.send(text_data=json.dumps({
            'type': 'message_reaction',
            'conversation_id': event['conversation_id'],
            'message_id': event['message_id'],
            'user_id': event['user_id'],
            'username': event['username'],
            'reaction': event['reaction']
        }))
    
    async def message_deleted(self, event):
        await self.send(text_data=json.dumps({
            'type': 'message_deleted',
            'conversation_id': event['conversation_id'],
            'message_id': event['message_id'],
            'delete_for_everyone': event['delete_for_everyone'],
            'user_id': event['user_id']
        }))
    
    async def message_edited(self, event):
        await self.send(text_data=json.dumps({
            'type': 'message_edited',
            'conversation_id': event['conversation_id'],
            'message_id': event['message_id'],
            'content': event['content'],
            'user_id': event['user_id']
        }))
    
    async def user_status(self, event):
        await self.send(text_data=json.dumps({
            'type': 'user_status',
            'user_id': event['user_id'],
            'username': event['username'],
            'status': event['status']
        }))

    async def auth_force_disconnect(self, event):
        try:
            await self.send(text_data=json.dumps({
                'type': 'auth.force_disconnect',
                'reason': event.get('reason', 'session_revoked'),
            }))
        finally:
            await self.close(code=4001)
    
    # Database operations
    @database_sync_to_async
    def is_session_valid(self):
        qs = User.objects.filter(id=self.user.id, is_active=True)
        if self.token_version is not None:
            qs = qs.filter(token_version=self.token_version)
        return qs.exists()

    @database_sync_to_async
    def is_conversation_participant(self, conversation_id):
        try:
            conv_id = int(conversation_id)
        except (TypeError, ValueError):
            return False
        return Conversation.objects.filter(
            id=conv_id,
            participants__id=self.user.id,
        ).exists()

    @database_sync_to_async
    def get_conversation_participants(self, conversation_id):
        try:
            conv = Conversation.objects.get(id=conversation_id)
            return list(conv.participants.values_list('id', flat=True))
        except Conversation.DoesNotExist:
            return []

    @database_sync_to_async
    def save_message(self, conversation_id, content, media_type, reply_to_id, location_data):
        try:
            conversation = Conversation.objects.get(
                id=conversation_id,
                participants__id=self.user.id,
            )
        except Conversation.DoesNotExist:
            return None

        allowed_ws_types = ('text', 'location')
        normalized_type = media_type if media_type in allowed_ws_types else 'text'

        message = Message.objects.create(
            conversation=conversation,
            sender_id=self.user.id,
            message_type=normalized_type,
            content=content
        )

        if isinstance(location_data, dict):
            message.latitude = location_data.get('latitude')
            message.longitude = location_data.get('longitude')
            message.location_name = location_data.get('name', '')
            message.save()

        if reply_to_id:
            try:
                reply_to_message = Message.objects.get(id=reply_to_id, conversation=conversation)
                message.reply_to = reply_to_message
                message.save()
            except Message.DoesNotExist:
                pass

        conversation.updated_at = timezone.now()
        conversation.save()

        participants = conversation.participants.exclude(id=self.user.id)
        for participant in participants:
            MessageReceipt.objects.create(message=message, user=participant)

        return {
            'id': message.id,
            'conversation': conversation.id,
            'sender': self.user.id,
            'sender_details': {
                'id': self.user.id,
                'username': self.user.username,
                'full_name': f"{self.user.first_name} {self.user.last_name}".strip() or self.user.username,
                'profile_picture': self.user.profile_picture.url if self.user.profile_picture else None,
            },
            'message_type': message.message_type,
            'content': message.content,
            'file_url': None,
            'file_name': None,
            'file_size': None,
            'reply_to': message.reply_to.id if message.reply_to else None,
            'reply_to_details': (
                {
                    'id': message.reply_to.id,
                    'content': (
                        'This message was deleted'
                        if (message.reply_to.is_deleted or message.reply_to.deleted_for_everyone)
                        else message.reply_to.content
                    ),
                    'sender_name': message.reply_to.sender.get_full_name() or message.reply_to.sender.username,
                    'message_type': message.reply_to.message_type,
                    'file_name': message.reply_to.file_name,
                }
                if message.reply_to
                else None
            ),
            'reactions': [],
            'created_at': message.created_at.isoformat(),
            'is_edited': message.is_edited,
            'is_read': message.is_read,
        }

    @database_sync_to_async
    def update_typing_status(self, conversation_id, is_typing):
        TypingStatus.objects.update_or_create(
            conversation_id=conversation_id,
            user_id=self.user.id,
            defaults={'is_typing': is_typing}
        )

    @database_sync_to_async
    def mark_message_read(self, conversation_id, message_id):
        try:
            message = Message.objects.get(
                id=message_id,
                conversation_id=conversation_id,
                conversation__participants__id=self.user.id,
            )
            message.is_read = True
            message.read_at = timezone.now()
            message.save()
            MessageReceipt.objects.filter(message=message, user_id=self.user.id).update(read_at=timezone.now())
            return True
        except Message.DoesNotExist:
            return False

    @database_sync_to_async
    def add_reaction(self, conversation_id, message_id, reaction):
        try:
            message = Message.objects.get(
                id=message_id,
                conversation_id=conversation_id,
                conversation__participants__id=self.user.id,
            )
            _, created = MessageReaction.objects.update_or_create(
                message=message,
                user_id=self.user.id,
                defaults={'reaction': reaction}
            )
            return {'created': created}
        except Message.DoesNotExist:
            return None

    @database_sync_to_async
    def delete_message(self, conversation_id, message_id, delete_for_everyone):
        try:
            message = Message.objects.get(
                id=message_id,
                conversation_id=conversation_id,
                sender_id=self.user.id,
            )
            if delete_for_everyone:
                message.deleted_for_everyone = True
            message.is_deleted = True
            message.save()
            return True
        except Message.DoesNotExist:
            return False

    @database_sync_to_async
    def edit_message(self, conversation_id, message_id, new_content):
        try:
            message = Message.objects.get(
                id=message_id,
                conversation_id=conversation_id,
                sender_id=self.user.id,
            )
            message.content = new_content
            message.is_edited = True
            message.save()
            return {'success': True}
        except Message.DoesNotExist:
            return {'success': False}