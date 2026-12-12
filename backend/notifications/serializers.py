from rest_framework import serializers
from .models import Notification, PushDeviceToken, UserNotificationPreference, is_valid_expo_push_token


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        exclude = ['dedupe_key']
        read_only_fields = [
            'user',
            'notification_type',
            'title',
            'message',
            'data',
            'content_type',
            'object_id',
            'created_at',
        ]


class PushDeviceTokenSerializer(serializers.ModelSerializer):
    class Meta:
        model = PushDeviceToken
        fields = [
            'id',
            'platform',
            'device_id',
            'is_active',
            'last_registered_at',
            'last_used_at',
            'created_at',
        ]
        read_only_fields = fields


class PushDeviceTokenRegisterSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=255)
    platform = serializers.ChoiceField(choices=PushDeviceToken.PLATFORM_CHOICES)
    device_id = serializers.CharField(max_length=128, required=False, allow_blank=True, default='')

    def validate_token(self, value: str) -> str:
        cleaned = (value or '').strip()
        if not is_valid_expo_push_token(cleaned):
            raise serializers.ValidationError('Must be a valid Expo push token.')
        return cleaned

    def validate_device_id(self, value: str) -> str:
        return (value or '').strip()[:128]


class PushDeviceTokenDeactivateSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=255)

    def validate_token(self, value: str) -> str:
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Push token is required.')
        return cleaned


class UserNotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserNotificationPreference
        fields = [
            'followed_farm_updates',
            'harvest_reminders',
            'order_updates',
            'cart_reminders',
            'updated_at',
        ]
        read_only_fields = ['updated_at']
