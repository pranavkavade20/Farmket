import logging

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import is_admin_user
from services.notification_service import NotificationService
from .models import Notification, NotificationDelivery, PushDeviceToken, UserNotificationPreference
from .serializers import (
    NotificationSerializer,
    PushDeviceTokenDeactivateSerializer,
    PushDeviceTokenRegisterSerializer,
    PushDeviceTokenSerializer,
    UserNotificationPreferenceSerializer,
)

logger = logging.getLogger(__name__)


class NotificationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'patch', 'post', 'head', 'options']

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    def perform_update(self, serializer):
        was_read = serializer.instance.is_read
        instance = serializer.save()
        if was_read != instance.is_read:
            NotificationService.broadcast_read_sync(self.request.user.id, notification_id=instance.id)

    @action(detail=False, methods=['get'], url_path='unread-count')
    def unread_count(self, request):
        count = NotificationService.get_unread_count(request.user.id)
        return Response({'unread_count': count})

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        NotificationService.broadcast_read_sync(request.user.id, notification_id=None)
        return Response({'status': 'all notifications marked as read', 'unread_count': 0})


class PushDeviceTokenRegisterView(APIView):
    """
    GET  /api/notifications/push-tokens/ -> list caller's registered mobile push tokens
    POST /api/notifications/push-tokens/ -> register/refresh Expo token (Buyer & Farmer only)
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if is_admin_user(request.user) or request.user.user_type not in ('buyer', 'farmer'):
            return Response(
                {'error': 'Push notifications on mobile are supported for Buyer and Farmer accounts only.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        tokens = PushDeviceToken.objects.filter(user=request.user)
        return Response(PushDeviceTokenSerializer(tokens, many=True).data)

    def post(self, request):
        if is_admin_user(request.user) or request.user.user_type not in ('buyer', 'farmer'):
            return Response(
                {'error': 'Push notifications on mobile are supported for Buyer and Farmer accounts only.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = PushDeviceTokenRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token_str = serializer.validated_data['token']
        platform = serializer.validated_data['platform']
        device_id = serializer.validated_data.get('device_id', '')

        created = False
        for attempt in range(2):
            try:
                with transaction.atomic():
                    existing = (
                        PushDeviceToken.objects.select_for_update()
                        .filter(token=token_str)
                        .first()
                    )
                    if existing:
                        reassigned_from_user_id = (
                            existing.user_id if existing.user_id != request.user.id else None
                        )
                        if reassigned_from_user_id is not None:
                            logger.info(
                                "Reassigning Expo push token id=%s from user=%s to user=%s",
                                existing.id,
                                reassigned_from_user_id,
                                request.user.id,
                            )
                        existing.user = request.user
                        existing.platform = platform
                        existing.device_id = device_id
                        existing.is_active = True
                        existing.last_error = ''
                        existing.save()

                        if reassigned_from_user_id is not None:
                            # Cancel any queued/in-flight old-owner deliveries atomically so old
                            # notifications can never be delivered to the new device owner.
                            NotificationDelivery.objects.select_for_update().filter(
                                device_token=existing,
                                status__in=(
                                    NotificationDelivery.STATUS_PENDING,
                                    NotificationDelivery.STATUS_FAILED_RETRYABLE,
                                    NotificationDelivery.STATUS_PROCESSING,
                                ),
                            ).exclude(notification__user_id=request.user.id).update(
                                status=NotificationDelivery.STATUS_FAILED_PERMANENT,
                                last_error_code='DeviceReassigned',
                                last_error_message='Device push token was reassigned to another user.',
                                updated_at=timezone.now(),
                            )
                        record = existing
                    else:
                        record = PushDeviceToken.objects.create(
                            user=request.user,
                            token=token_str,
                            platform=platform,
                            device_id=device_id,
                            is_active=True,
                            last_error='',
                        )
                        created = True
                break
            except IntegrityError:
                if attempt == 1:
                    raise

        return Response(
            PushDeviceTokenSerializer(record).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class PushDeviceTokenDeactivateView(APIView):
    """
    POST /api/notifications/push-tokens/deactivate/ -> deactivate caller's own device token
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if is_admin_user(request.user) or request.user.user_type not in ('buyer', 'farmer'):
            return Response(
                {'error': 'Push notifications on mobile are supported for Buyer and Farmer accounts only.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = PushDeviceTokenDeactivateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token_str = serializer.validated_data['token']

        updated = PushDeviceToken.objects.filter(
            user=request.user,
            token=token_str,
            is_active=True,
        ).update(is_active=False, last_error='user_deactivated')

        return Response({'status': 'deactivated', 'deactivated': updated})


class NotificationPreferenceView(APIView):
    """GET / PATCH /api/notifications/preferences/ — Manage caller opt-in notification settings."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        pref = UserNotificationPreference.get_for_user(request.user)
        return Response(UserNotificationPreferenceSerializer(pref).data)

    def patch(self, request):
        pref = UserNotificationPreference.get_for_user(request.user)
        serializer = UserNotificationPreferenceSerializer(pref, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
