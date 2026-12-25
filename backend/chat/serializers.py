from rest_framework import serializers
from .models import Conversation, Message, MessageReceipt, MessageReaction
from accounts.serializers import UserSerializer

from django.conf import settings

MEDIA_BASE = settings.BACKEND_BASE_URL

class MessageReactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = MessageReaction
        fields = ['id', 'message', 'user', 'reaction', 'created_at']
        read_only_fields = ['user', 'created_at']


class MessageReceiptSerializer(serializers.ModelSerializer):
    class Meta:
        model = MessageReceipt
        fields = ['id', 'user', 'delivered_at', 'read_at']


class MessageSerializer(serializers.ModelSerializer):
    sender_details = UserSerializer(source='sender', read_only=True)
    reactions = MessageReactionSerializer(many=True, read_only=True)
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()
    reply_to_details = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = [
            'id', 'conversation', 'sender', 'sender_details',
            'message_type', 'content',
            'image', 'video', 'audio', 'document',
            'file_url', 'file_name', 'file_size', 'client_message_id',
            'latitude', 'longitude', 'location_name',
            'is_read', 'is_edited', 'is_deleted', 'deleted_for_everyone',
            'reply_to', 'reply_to_details',
            'reactions',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'sender', 'original_filename', 'file_size',
            'created_at', 'updated_at', 'file_url', 'file_name',
        ]
        extra_kwargs = {
            'image': {'write_only': True, 'required': False},
            'video': {'write_only': True, 'required': False},
            'audio': {'write_only': True, 'required': False},
            'document': {'write_only': True, 'required': False},
            'client_message_id': {'required': False, 'allow_null': True, 'allow_blank': True},
        }

    def validate(self, attrs):
        if self.instance is not None:
            request = self.context.get('request')
            files = getattr(request, 'FILES', {}) if request else {}
            attachment_fields = ('image', 'video', 'audio', 'document')
            for field_name in attachment_fields:
                if (
                    attrs.get(field_name) is not None
                    or field_name in files
                    or (
                        hasattr(self, 'initial_data')
                        and field_name in self.initial_data
                        and self.initial_data.get(field_name) not in (None, '')
                    )
                ):
                    raise serializers.ValidationError(
                        {field_name: 'Message attachments cannot be modified after creation.'}
                    )

            if 'message_type' in attrs and attrs['message_type'] != self.instance.message_type:
                raise serializers.ValidationError(
                    {'message_type': 'Message type cannot be changed after creation.'}
                )

            if 'conversation' in attrs and attrs['conversation'].id != self.instance.conversation_id:
                raise serializers.ValidationError(
                    {'conversation': 'Conversation cannot be changed after creation.'}
                )

            if 'client_message_id' in attrs:
                incoming_cid = (attrs['client_message_id'] or '').strip()[:64] or None
                if incoming_cid != self.instance.client_message_id:
                    raise serializers.ValidationError(
                        {'client_message_id': 'client_message_id cannot be modified after creation.'}
                    )

            if hasattr(self, 'initial_data'):
                if (
                    'original_filename' in self.initial_data
                    and self.initial_data.get('original_filename') != self.instance.original_filename
                ):
                    raise serializers.ValidationError(
                        {'original_filename': 'original_filename is immutable.'}
                    )
                if 'file_size' in self.initial_data:
                    raw_size = self.initial_data.get('file_size')
                    if raw_size not in (None, '') and str(raw_size) != str(self.instance.file_size):
                        raise serializers.ValidationError(
                            {'file_size': 'file_size is immutable.'}
                        )
        return attrs

    def update(self, instance, validated_data):
        for immutable_field in (
            'conversation', 'sender', 'message_type',
            'image', 'video', 'audio', 'document',
            'original_filename', 'file_size', 'client_message_id', 'reply_to',
        ):
            validated_data.pop(immutable_field, None)
        return super().update(instance, validated_data)

    def get_file_url(self, obj):
        from services.chat_media_service import ChatMediaService

        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        return ChatMediaService.build_attachment_url(obj, user=user, request=request)

    def get_file_name(self, obj):
        return obj.file_name

    def get_reply_to_details(self, obj):
        if obj.reply_to:
            target = obj.reply_to
            return {
                'id': target.id,
                'content': 'This message was deleted' if (target.is_deleted or target.deleted_for_everyone) else target.content,
                'sender_name': target.sender.get_full_name() or target.sender.username,
                'message_type': target.message_type,
                'file_name': target.file_name,
            }
        return None


class ConversationSerializer(serializers.ModelSerializer):
    participants_details = UserSerializer(source='participants', many=True, read_only=True)
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()
    group_icon_url = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = [
            'id', 'participants', 'participants_details',
            'created_at', 'updated_at',
            'is_group', 'group_name', 'group_icon', 'group_icon_url',
            'last_message', 'unread_count',
        ]

    def get_last_message(self, obj):
        prefetched = getattr(obj, '_prefetched_ordered_messages', None)
        if prefetched is not None:
            msg = prefetched[0] if prefetched else None
        else:
            msg = (
                obj.messages.select_related('sender', 'reply_to', 'reply_to__sender')
                .prefetch_related('reactions', 'reactions__user')
                .order_by('-created_at', '-id')
                .first()
            )
        if msg:
            return MessageSerializer(msg, context=self.context).data
        return None

    def get_unread_count(self, obj):
        annotated = getattr(obj, '_unread_count', None)
        if annotated is not None:
            return int(annotated)
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.unread_count(request.user)
        return 0

    def get_group_icon_url(self, obj):
        request = self.context.get('request')
        if obj.group_icon and request:
            return request.build_absolute_uri(obj.group_icon.url)
        return None
