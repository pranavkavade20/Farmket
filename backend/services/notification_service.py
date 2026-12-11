import logging
from typing import Iterable

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.contrib.contenttypes.models import ContentType
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone

logger = logging.getLogger(__name__)


def _serialize_notification(notification) -> dict:
    from notifications.serializers import NotificationSerializer

    return NotificationSerializer(notification).data


def _safe_group_send(group_name: str, payload: dict) -> None:
    try:
        channel_layer = get_channel_layer()
        if channel_layer is not None:
            async_to_sync(channel_layer.group_send)(group_name, payload)
    except Exception as exc:
        logger.warning("Notification WebSocket dispatch skipped for %s (%s).", group_name, exc)


def _safe_enqueue_push(delivery_ids: list[int]) -> None:
    if not delivery_ids:
        return
    try:
        from notifications.tasks import deliver_pending_push_notifications

        deliver_pending_push_notifications.delay(delivery_ids)
    except Exception as exc:
        logger.warning(
            "Could not enqueue push delivery task for deliveries %s (%s). "
            "Pending NotificationDelivery rows remain recoverable via Beat.",
            delivery_ids,
            exc,
        )


def _is_push_eligible_user(user) -> bool:
    if not user or not getattr(user, 'is_active', False):
        return False
    if getattr(user, 'is_staff', False):
        return False
    return getattr(user, 'user_type', None) in ('buyer', 'farmer')


class NotificationService:
    """
    Centralized service for creating persistent in-app Notifications, staging
    per-device NotificationDelivery push outbox rows, and dispatching WebSocket
    and Celery push work strictly after transaction commit.
    """

    @staticmethod
    def get_unread_count(user_id: int) -> int:
        from notifications.models import Notification

        return Notification.objects.filter(user_id=user_id, is_read=False).count()

    @staticmethod
    def get_active_admin_users():
        from django.contrib.auth import get_user_model

        User = get_user_model()
        return list(
            User.objects.filter(is_active=True)
            .filter(Q(is_staff=True) | Q(user_type='admin'))
            .distinct()
        )

    @staticmethod
    def notify_user(
        *,
        user,
        notification_type: str,
        title: str,
        message: str,
        content_object=None,
        content_type: ContentType | None = None,
        object_id: int | None = None,
        data: dict | None = None,
        dedupe_key: str | None = None,
        send_push: bool = True,
    ):
        notifications = NotificationService.notify_users_bulk(
            [
                {
                    'user': user,
                    'notification_type': notification_type,
                    'title': title,
                    'message': message,
                    'content_object': content_object,
                    'content_type': content_type,
                    'object_id': object_id,
                    'data': data or {},
                    'dedupe_key': dedupe_key,
                    'send_push': send_push,
                }
            ]
        )
        return notifications[0] if notifications else None

    @staticmethod
    def notify_users_bulk(entries: Iterable[dict]) -> list:
        """
        Persist multiple notifications idempotently, create per-device
        NotificationDelivery outbox records for eligible Buyer/Farmer tokens,
        and schedule post-commit WS & push dispatch.
        """
        from notifications.models import (
            Notification,
            NotificationDelivery,
            PushDeviceToken,
            normalize_dedupe_key,
        )

        entry_list = list(entries)
        if not entry_list:
            return []

        ct_cache: dict[type, ContentType] = {}
        prepared: list[dict] = []
        seen_batch_dedupe: set[tuple[int, str]] = set()
        candidate_dedupe_keys: set[str] = set()
        candidate_user_ids: set[int] = set()

        for raw in entry_list:
            user = raw.get('user')
            user_id = raw.get('user_id') or (user.id if user is not None else None)
            if not user_id:
                continue

            norm_key = normalize_dedupe_key(raw.get('dedupe_key'))
            if norm_key is not None:
                pair = (user_id, norm_key)
                if pair in seen_batch_dedupe:
                    continue
                seen_batch_dedupe.add(pair)
                candidate_dedupe_keys.add(norm_key)
                candidate_user_ids.add(user_id)

            ct = raw.get('content_type')
            obj_id = raw.get('object_id')
            content_obj = raw.get('content_object')
            if content_obj is not None and ct is None:
                model_cls = type(content_obj)
                if model_cls not in ct_cache:
                    ct_cache[model_cls] = ContentType.objects.get_for_model(model_cls)
                ct = ct_cache[model_cls]
                if obj_id is None:
                    obj_id = getattr(content_obj, 'pk', None)

            prepared.append(
                {
                    'user': user,
                    'user_id': user_id,
                    'notification_type': raw['notification_type'],
                    'title': str(raw['title'])[:200],
                    'message': str(raw['message']),
                    'content_type': ct,
                    'object_id': obj_id,
                    'data': dict(raw.get('data') or {}),
                    'dedupe_key': norm_key,
                    'send_push': bool(raw.get('send_push', True)),
                }
            )

        if not prepared:
            return []

        existing_pairs: set[tuple[int, str]] = set()
        if candidate_dedupe_keys:
            existing_pairs = set(
                Notification.objects.filter(
                    user_id__in=candidate_user_ids,
                    dedupe_key__in=candidate_dedupe_keys,
                ).values_list('user_id', 'dedupe_key')
            )

        to_create: list[tuple[dict, Notification]] = []
        for item in prepared:
            if item['dedupe_key'] is not None and (item['user_id'], item['dedupe_key']) in existing_pairs:
                continue
            notif = Notification(
                user_id=item['user_id'],
                notification_type=item['notification_type'],
                title=item['title'],
                message=item['message'],
                data=item['data'],
                dedupe_key=item['dedupe_key'],
                content_type=item['content_type'],
                object_id=item['object_id'],
            )
            to_create.append((item, notif))

        if not to_create:
            return []

        created_items: list[tuple[dict, Notification]] = []
        objs = [notif for _, notif in to_create]
        try:
            with transaction.atomic():
                Notification.objects.bulk_create(objs)
            created_items = to_create
        except IntegrityError:
            # Handle concurrent (user_id, dedupe_key) race item-by-item without failing callers
            for item, notif in to_create:
                try:
                    with transaction.atomic():
                        notif.save()
                    created_items.append((item, notif))
                except IntegrityError:
                    logger.info(
                        "Skipping duplicate notification for user=%s dedupe_key=%s",
                        item['user_id'],
                        item['dedupe_key'],
                    )

        if not created_items:
            return []

        created_notifications = [notif for _, notif in created_items]

        # Stage per-device NotificationDelivery rows only for non-admin Buyer/Farmer users
        push_candidate_notif_by_user: dict[int, list[Notification]] = {}
        push_user_ids: set[int] = set()
        for item, notif in created_items:
            if not item['send_push']:
                continue
            push_user_ids.add(item['user_id'])
            push_candidate_notif_by_user.setdefault(item['user_id'], []).append(notif)

        delivery_ids: list[int] = []
        if push_user_ids:
            active_tokens = list(
                PushDeviceToken.objects.select_related('user')
                .filter(
                    user_id__in=push_user_ids,
                    is_active=True,
                    user__is_active=True,
                    user__is_staff=False,
                    user__user_type__in=('buyer', 'farmer'),
                )
                .order_by('id')
            )
            if active_tokens:
                now = timezone.now()
                deliveries_to_stage: list[NotificationDelivery] = []
                for token in active_tokens:
                    if not _is_push_eligible_user(token.user):
                        continue
                    for notif in push_candidate_notif_by_user.get(token.user_id, []):
                        deliveries_to_stage.append(
                            NotificationDelivery(
                                notification_id=notif.pk,
                                device_token_id=token.pk,
                                status=NotificationDelivery.STATUS_PENDING,
                                next_attempt_at=now,
                            )
                        )
                if deliveries_to_stage:
                    NotificationDelivery.objects.bulk_create(
                        deliveries_to_stage,
                        ignore_conflicts=True,
                    )
                    notif_ids = [n.pk for n in created_notifications]
                    delivery_ids = list(
                        NotificationDelivery.objects.filter(
                            notification_id__in=notif_ids,
                            status=NotificationDelivery.STATUS_PENDING,
                        ).values_list('id', flat=True)
                    )

        ws_payloads: list[tuple[str, dict]] = []
        unread_cache: dict[int, int] = {}
        for notif in created_notifications:
            if notif.user_id not in unread_cache:
                unread_cache[notif.user_id] = NotificationService.get_unread_count(notif.user_id)
            ws_payloads.append(
                (
                    f'notifications_user_{notif.user_id}',
                    {
                        'type': 'notification_event',
                        'event': 'notification.created',
                        'notification': _serialize_notification(notif),
                        'unread_count': unread_cache[notif.user_id],
                    },
                )
            )

        def _dispatch_after_commit():
            for group_name, payload in ws_payloads:
                _safe_group_send(group_name, payload)
            if delivery_ids:
                _safe_enqueue_push(delivery_ids)

        transaction.on_commit(_dispatch_after_commit)
        return created_notifications

    @staticmethod
    def broadcast_read_sync(user_id: int, notification_id: int | None = None) -> None:
        unread_count = NotificationService.get_unread_count(user_id)
        event_name = 'notification.read' if notification_id is not None else 'notification.all_read'
        payload = {
            'type': 'notification_event',
            'event': event_name,
            'notification_id': notification_id,
            'unread_count': unread_count,
        }
        transaction.on_commit(lambda: _safe_group_send(f'notifications_user_{user_id}', payload))

    @staticmethod
    def broadcast_force_disconnect(
        user_id: int,
        reason: str = 'session_revoked',
        include_chat: bool = False,
    ) -> None:
        payload = {
            'type': 'auth_force_disconnect',
            'reason': reason,
        }

        def _dispatch():
            _safe_group_send(f'notifications_user_{user_id}', payload)
            if include_chat:
                _safe_group_send(f'user_{user_id}', payload)

        transaction.on_commit(_dispatch)
