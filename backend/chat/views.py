from rest_framework import viewsets, permissions, status, filters
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Count, OuterRef, Prefetch, Q, Subquery
from django.contrib.auth import get_user_model
from django.http import FileResponse, HttpResponse, StreamingHttpResponse
from django.utils import timezone
import re
from .models import Conversation, Message, MessageReaction
from .serializers import ConversationSerializer, MessageSerializer, MessageReactionSerializer

User = get_user_model()


def _safe_delete_storage_path(storage, stored_name: str) -> None:
    try:
        storage.delete(stored_name)
    except Exception:
        pass


def _stream_file_range(file_handle, start: int, length: int, chunk_size: int = 65536):
    try:
        file_handle.seek(start)
        remaining = length
        while remaining > 0:
            chunk = file_handle.read(min(chunk_size, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk
    finally:
        file_handle.close()


class ConversationViewSet(viewsets.ModelViewSet):
    serializer_class = ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        last_msg_sq = (
            Message.objects.filter(conversation_id=OuterRef('pk'))
            .order_by('-created_at', '-id')
            .values('id')[:1]
        )
        return (
            Conversation.objects.filter(participants=user)
            .annotate(
                _unread_count=Count(
                    'messages',
                    filter=Q(messages__is_read=False) & ~Q(messages__sender=user),
                    distinct=True,
                ),
                _last_message_id=Subquery(last_msg_sq),
            )
            .prefetch_related(
                'participants',
                Prefetch(
                    'messages',
                    queryset=Message.objects.select_related('sender', 'reply_to', 'reply_to__sender')
                    .prefetch_related('reactions', 'reactions__user')
                    .order_by('-created_at', '-id'),
                    to_attr='_prefetched_ordered_messages',
                ),
            )
            .order_by('-updated_at', '-id')
        )

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx['request'] = self.request
        return ctx

    def create(self, request, *args, **kwargs):
        """Get or create a 1:1 conversation with another user."""
        participant_ids = request.data.get('participants', [])
        if not participant_ids:
            return Response({'error': 'participants required'}, status=status.HTTP_400_BAD_REQUEST)

        other_user_id = participant_ids[0] if isinstance(participant_ids, list) else participant_ids
        try:
            other_user = User.objects.get(id=other_user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        # Find existing 1:1 conversation
        existing = Conversation.objects.filter(
            participants=request.user, is_group=False
        ).filter(participants=other_user)

        if existing.exists():
            conv = existing.first()
            serializer = self.get_serializer(conv)
            return Response(serializer.data)

        # Create new conversation
        conv = Conversation.objects.create(is_group=False)
        conv.participants.add(request.user, other_user)
        serializer = self.get_serializer(conv)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        conversation = self.get_object()
        conversation.messages.exclude(sender=request.user).update(is_read=True)
        return Response({'status': 'messages marked as read'})

    @action(detail=False, methods=['get'])
    def search_users(self, request):
        """Search users to start a new conversation with."""
        q = request.query_params.get('q', '').strip()
        if len(q) < 2:
            return Response([])
        users = User.objects.filter(
            Q(username__icontains=q) | Q(first_name__icontains=q) | Q(last_name__icontains=q)
        ).exclude(id=request.user.id)[:20]

        data = []
        for u in users:
            pic = None
            if u.profile_picture:
                pic = request.build_absolute_uri(u.profile_picture.url)
            data.append({
                'id': u.id,
                'username': u.username,
                'full_name': f'{u.first_name} {u.last_name}'.strip() or u.username,
                'profile_picture': pic,
                'user_type': u.user_type,
            })
        return Response(data)


class MessageViewSet(viewsets.ModelViewSet):
    serializer_class = MessageSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['created_at']
    ordering = ['created_at']

    def get_queryset(self):
        qs = Message.objects.filter(conversation__participants=self.request.user)
        conversation_id = self.request.query_params.get('conversation')
        if conversation_id:
            qs = qs.filter(conversation_id=conversation_id)
        return qs.select_related('sender', 'reply_to__sender').prefetch_related('reactions')

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx['request'] = self.request
        return ctx

    def create(self, request, *args, **kwargs):
        from services.chat_media_service import ChatMediaService, MEDIA_MESSAGE_TYPES

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        conversation = serializer.validated_data.get('conversation')
        if not conversation or not conversation.participants.filter(id=request.user.id).exists():
            raise PermissionDenied('You are not a participant in this conversation.')

        msg_type = serializer.validated_data.get('message_type', 'text')
        attached_fields = [
            f for f in MEDIA_MESSAGE_TYPES if serializer.validated_data.get(f) is not None
        ]
        if attached_fields or msg_type in MEDIA_MESSAGE_TYPES:
            if msg_type not in MEDIA_MESSAGE_TYPES:
                raise DRFValidationError({'message_type': 'A valid media message_type is required when attaching a file.'})
            if len(attached_fields) != 1 or attached_fields[0] != msg_type:
                raise DRFValidationError({msg_type: f'Provide exactly one {msg_type} file matching message_type.'})

            reply_to = serializer.validated_data.get('reply_to')
            try:
                message, created = ChatMediaService.create_media_message(
                    user=request.user,
                    conversation_id=conversation.id,
                    message_type=msg_type,
                    file_obj=serializer.validated_data[msg_type],
                    content=serializer.validated_data.get('content', ''),
                    reply_to_id=reply_to.id if reply_to else None,
                    client_message_id=serializer.validated_data.get('client_message_id'),
                )
            except LookupError:
                raise PermissionDenied('You are not a participant in this conversation.')
            except DjangoValidationError as exc:
                detail = exc.messages[0] if getattr(exc, 'messages', None) else str(exc)
                raise DRFValidationError({'file': detail})

            out_serializer = self.get_serializer(message)
            return Response(
                out_serializer.data,
                status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
            )

        client_id = (serializer.validated_data.get('client_message_id') or '').strip()[:64] or None
        reply_to = serializer.validated_data.get('reply_to')
        if reply_to and reply_to.conversation_id != conversation.id:
            raise DRFValidationError({'reply_to': 'Reply target must belong to the same conversation.'})

        if client_id:
            existing = Message.objects.filter(
                conversation=conversation,
                sender=request.user,
                client_message_id=client_id,
            ).first()
            if existing:
                return Response(self.get_serializer(existing).data, status=status.HTTP_200_OK)

        try:
            with transaction.atomic():
                instance = serializer.save(sender=request.user)
                conversation.updated_at = timezone.now()
                conversation.save(update_fields=['updated_at'])
        except IntegrityError:
            if client_id:
                existing = Message.objects.filter(
                    conversation=conversation,
                    sender=request.user,
                    client_message_id=client_id,
                ).first()
                if existing:
                    return Response(self.get_serializer(existing).data, status=status.HTTP_200_OK)
            raise

        out_serializer = self.get_serializer(instance)
        headers = self.get_success_headers(out_serializer.data)
        return Response(out_serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def perform_update(self, serializer):
        from services.chat_media_service import MEDIA_MESSAGE_TYPES

        instance = serializer.instance
        if instance.sender_id != self.request.user.id:
            raise PermissionDenied('You can only update your own messages.')
        for field_name in MEDIA_MESSAGE_TYPES:
            if field_name in self.request.FILES:
                raise DRFValidationError({field_name: 'Message attachments cannot be modified after creation.'})
        save_kwargs = {}
        if 'content' in serializer.validated_data and not serializer.validated_data.get('is_deleted'):
            save_kwargs['is_edited'] = serializer.validated_data.get('is_edited', True)
        serializer.save(**save_kwargs)

    def perform_destroy(self, instance):
        if instance.sender_id != self.request.user.id:
            raise PermissionDenied('You can only delete your own messages.')
        field_file = instance.get_attachment_field()
        stored_name = field_file.name if field_file else None
        storage = field_file.storage if field_file else None
        instance.delete()
        if stored_name and storage:
            transaction.on_commit(lambda: _safe_delete_storage_path(storage, stored_name))

    @action(detail=True, methods=['post'])
    def react(self, request, pk=None):
        """Add or remove an emoji reaction on a message."""
        message = self.get_object()
        reaction_emoji = request.data.get('reaction')
        if not reaction_emoji:
            return Response({'error': 'reaction required'}, status=status.HTTP_400_BAD_REQUEST)

        obj, created = MessageReaction.objects.update_or_create(
            message=message,
            user=request.user,
            defaults={'reaction': reaction_emoji}
        )
        return Response({'status': 'created' if created else 'updated', 'reaction': reaction_emoji})

    @action(detail=True, methods=['delete'], url_path='unreact')
    def unreact(self, request, pk=None):
        """Remove a reaction from a message."""
        message = self.get_object()
        MessageReaction.objects.filter(message=message, user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['post'], url_path='upload_media')
    def upload_media(self, request):
        """
        Upload media (image/video/audio/document) and create a message safely.
        Expected form fields: conversation (int), message_type (str), file (file),
        optional content (str), optional reply_to (int), optional client_message_id (str).
        """
        from services.chat_media_service import ChatMediaService

        conv_id_raw = request.data.get('conversation')
        msg_type = request.data.get('message_type', 'image')
        content = request.data.get('content', '')
        reply_to_raw = request.data.get('reply_to')
        client_message_id = request.data.get('client_message_id')
        file_obj = request.FILES.get('file')

        if not conv_id_raw or not file_obj:
            return Response({'error': 'conversation and file are required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            conv_id = int(conv_id_raw)
        except (TypeError, ValueError):
            return Response({'error': 'Invalid conversation ID.'}, status=status.HTTP_400_BAD_REQUEST)

        reply_to_id = None
        if reply_to_raw not in (None, ''):
            try:
                reply_to_id = int(reply_to_raw)
            except (TypeError, ValueError):
                return Response({'error': 'Invalid reply_to ID.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            message, created = ChatMediaService.create_media_message(
                user=request.user,
                conversation_id=conv_id,
                message_type=msg_type,
                file_obj=file_obj,
                content=content,
                reply_to_id=reply_to_id,
                client_message_id=client_message_id,
            )
        except LookupError:
            return Response({'error': 'Conversation not found'}, status=status.HTTP_404_NOT_FOUND)
        except DjangoValidationError as exc:
            detail = exc.messages[0] if getattr(exc, 'messages', None) else str(exc)
            return Response({'error': detail}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(message)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=['post'],
        url_path='attachment-link',
        permission_classes=[permissions.IsAuthenticated],
    )
    def attachment_link(self, request, pk=None):
        """Mint a fresh short-lived, participant- and message-scoped signed attachment URL."""
        from services.chat_media_service import ChatMediaService

        message = Message.objects.select_related('conversation').filter(pk=pk).first()
        if not message:
            return Response({'error': 'Message not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not message.conversation.participants.filter(id=request.user.id).exists():
            return Response(
                {'error': 'You are not a participant in this conversation.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        if message.is_deleted or message.deleted_for_everyone or not message.has_attachment:
            return Response({'error': 'Attachment not available.'}, status=status.HTTP_404_NOT_FOUND)

        url = ChatMediaService.build_attachment_url(message, request.user, request=request)
        return Response({
            'file_url': url,
            'file_name': message.file_name,
            'file_size': message.file_size,
            'expires_in': int(getattr(settings, 'CHAT_ATTACHMENT_TOKEN_MAX_AGE', 900)),
        })

    @action(
        detail=True,
        methods=['get'],
        url_path='attachment',
        permission_classes=[permissions.AllowAny],
    )
    def attachment(self, request, pk=None):
        """
        Stream a private chat attachment after participant authorization via either
        authenticated JWT header or short-lived, user+message-scoped signed token.
        """
        from services.chat_media_service import ChatMediaService

        message = Message.objects.select_related('conversation').filter(pk=pk).first()
        if not message or message.is_deleted or message.deleted_for_everyone or not message.has_attachment:
            return Response({'error': 'Attachment not found.'}, status=status.HTTP_404_NOT_FOUND)

        token = request.query_params.get('token')
        if token:
            verified = ChatMediaService.verify_attachment_token(token, message.id)
            if not verified:
                return Response(
                    {'error': 'Invalid or expired attachment access token.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            uid, token_version = verified
            if request.user.is_authenticated and request.user.id != uid:
                return Response(
                    {'error': 'Signed attachment token does not belong to the authenticated user.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            token_user = User.objects.filter(pk=uid, is_active=True).first()
            if (
                not token_user
                or int(getattr(token_user, 'token_version', 1) or 1) != token_version
                or not message.conversation.participants.filter(id=token_user.id).exists()
            ):
                return Response(
                    {'error': 'You do not have permission to access this attachment.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        elif request.user.is_authenticated:
            if (
                not getattr(request.user, 'is_active', False)
                or not message.conversation.participants.filter(id=request.user.id).exists()
            ):
                return Response(
                    {'error': 'You are not a participant in this conversation.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        else:
            return Response(
                {'error': 'Authentication credentials were not provided.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        field = message.get_attachment_field()
        if not field or not field.name:
            return Response({'error': 'Attachment not found.'}, status=status.HTTP_404_NOT_FOUND)

        mime_type, safe_name, is_inline = ChatMediaService.get_attachment_content_info(message)
        if (
            getattr(settings, 'USE_S3_STORAGE', False)
            and getattr(settings, 'PRIVATE_MEDIA_PRESIGNED_REDIRECT', False)
            and not request.META.get('HTTP_RANGE')
        ):
            presigned_url = field.storage.url(field.name)
            resp = HttpResponse(status=status.HTTP_302_FOUND)
            resp['Location'] = presigned_url
            resp['Cache-Control'] = 'private, no-store'
            resp['X-Content-Type-Options'] = 'nosniff'
            return resp

        try:
            file_handle = field.open('rb')
        except (FileNotFoundError, OSError):
            return Response({'error': 'Attachment file unavailable.'}, status=status.HTTP_404_NOT_FOUND)

        disposition_type = 'inline' if is_inline else 'attachment'
        safe_header_name = safe_name.replace('"', '')

        try:
            try:
                total_size = field.size
            except Exception:
                total_size = None

            range_header = request.META.get('HTTP_RANGE', '').strip()
            if range_header:
                range_match = re.match(r'^bytes=(\d+)-(\d*)$', range_header)
                if not range_match or not total_size or total_size <= 0:
                    file_handle.close()
                    resp = HttpResponse(status=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE)
                    if total_size:
                        resp['Content-Range'] = f'bytes */{total_size}'
                    return resp

                start = int(range_match.group(1))
                end = int(range_match.group(2)) if range_match.group(2) else total_size - 1
                if start >= total_size or end < start:
                    file_handle.close()
                    resp = HttpResponse(status=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE)
                    resp['Content-Range'] = f'bytes */{total_size}'
                    return resp

                end = min(end, total_size - 1)
                length = end - start + 1
                response = StreamingHttpResponse(
                    _stream_file_range(file_handle, start, length),
                    status=status.HTTP_206_PARTIAL_CONTENT,
                    content_type=mime_type,
                )
                response['Content-Range'] = f'bytes {start}-{end}/{total_size}'
                response['Content-Length'] = str(length)
            else:
                response = FileResponse(file_handle, content_type=mime_type)
                if total_size is not None:
                    response['Content-Length'] = str(total_size)
        except Exception:
            file_handle.close()
            raise

        response['Content-Disposition'] = f'{disposition_type}; filename="{safe_header_name}"'
        response['Accept-Ranges'] = 'bytes'
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response


class MessageReactionViewSet(viewsets.ModelViewSet):
    serializer_class = MessageReactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return MessageReaction.objects.filter(message__conversation__participants=self.request.user)

    def perform_create(self, serializer):
        message = serializer.validated_data.get('message')
        if not message or not message.conversation.participants.filter(id=self.request.user.id).exists():
            raise PermissionDenied('You are not a participant in this conversation.')
        serializer.save(user=self.request.user)
