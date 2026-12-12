import json
import logging
import urllib.error
import urllib.request
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.db import OperationalError, transaction
from django.db.models import F, Q
from django.utils import timezone

from .models import NotificationDelivery, PushDeviceToken

logger = logging.getLogger(__name__)

EXPO_SEND_BATCH_SIZE = 100
EXPO_RECEIPT_BATCH_SIZE = 1000
MAX_PUSH_ATTEMPTS = 5
STALE_PROCESSING_MINUTES = 5
RECEIPT_MIN_AGE_MINUTES = 15
RECEIPT_EXPIRY_HOURS = 24
SAFE_PUSH_DATA_KEYS = (
    'kind',
    'order_id',
    'item_id',
    'crop_growth_id',
    'product_id',
    'product_slug',
    'reservation_id',
    'refund_id',
    'conversation_id',
    'status',
    'days_remaining',
    'fully_paid',
)


def _chunked(seq: list, size: int):
    for idx in range(0, len(seq), size):
        yield seq[idx : idx + size]


def _retry_delay_seconds(attempt_count: int) -> int:
    return min(30 * (2 ** max(0, attempt_count - 1)), 1800)


def _post_expo_json(endpoint_path: str, payload: dict | list) -> dict:
    base_url = getattr(settings, 'EXPO_PUSH_API_URL', 'https://exp.host/--/api/v2/push').rstrip('/')
    url = f"{base_url}/{endpoint_path.lstrip('/')}"
    body = json.dumps(payload).encode('utf-8')
    headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip, deflate',
    }
    access_token = getattr(settings, 'EXPO_PUSH_ACCESS_TOKEN', '').strip()
    if access_token:
        headers['Authorization'] = f'Bearer {access_token}'

    req = urllib.request.Request(url=url, data=body, headers=headers, method='POST')
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = resp.read().decode('utf-8')
        return json.loads(raw) if raw else {}


def build_expo_push_payload(delivery: NotificationDelivery) -> dict:
    """
    Build a minimal, privacy-safe Expo push message for a single device delivery.
    Excludes PII, addresses, emails, phones, and payment secrets.
    """
    notif = delivery.notification
    raw_data = notif.data if isinstance(notif.data, dict) else {}
    safe_data = {
        'notification_id': notif.id,
        'notification_type': notif.notification_type,
    }
    for key in SAFE_PUSH_DATA_KEYS:
        if key in raw_data and raw_data[key] is not None:
            safe_data[key] = raw_data[key]

    channel_id = (
        'orders'
        if notif.notification_type in ('order_update', 'payment_update', 'refund_update')
        else 'default'
    )
    return {
        'to': delivery.device_token.token,
        'title': (notif.title or 'Farmket Notification')[:120],
        'body': (notif.message or '')[:180],
        'sound': 'default',
        'channelId': channel_id,
        'data': safe_data,
    }


def _mark_retryable_or_permanent(delivery: NotificationDelivery, error_code: str, error_message: str, now) -> None:
    delivery.last_error_code = error_code[:64]
    delivery.last_error_message = error_message[:500]
    if delivery.attempt_count >= MAX_PUSH_ATTEMPTS:
        delivery.status = NotificationDelivery.STATUS_FAILED_PERMANENT
    else:
        delivery.status = NotificationDelivery.STATUS_FAILED_RETRYABLE
        delivery.next_attempt_at = now + timedelta(seconds=_retry_delay_seconds(delivery.attempt_count))
    delivery.save(
        update_fields=[
            'status',
            'next_attempt_at',
            'last_error_code',
            'last_error_message',
            'updated_at',
        ]
    )


def _deactivate_device_token(token_id: int, reason: str) -> None:
    PushDeviceToken.objects.filter(pk=token_id, is_active=True).update(
        is_active=False,
        last_error=reason[:255],
    )


@shared_task(bind=True, autoretry_for=(OperationalError,), retry_backoff=True, max_retries=3)
def deliver_pending_push_notifications(self, delivery_ids: list[int] | None = None) -> dict:
    """
    Send pending or due retryable NotificationDelivery rows to Expo Push API
    in batches of up to 100. Claims rows under lock, then executes HTTPS calls
    outside database transactions.
    """
    if not getattr(settings, 'EXPO_PUSH_ENABLED', True):
        return {'claimed': 0, 'submitted': 0, 'retryable': 0, 'permanent_failed': 0}

    now = timezone.now()
    claimed_ids: list[int] = []

    with transaction.atomic():
        qs = (
            NotificationDelivery.objects.select_for_update(skip_locked=True)
            .filter(
                status__in=(
                    NotificationDelivery.STATUS_PENDING,
                    NotificationDelivery.STATUS_FAILED_RETRYABLE,
                ),
                next_attempt_at__lte=now,
                device_token__is_active=True,
                device_token__user__is_active=True,
                device_token__user__is_staff=False,
                device_token__user__user_type__in=('buyer', 'farmer'),
                notification__user_id=F('device_token__user_id'),
            )
            .order_by('created_at', 'id')
        )
        if delivery_ids is not None:
            if not delivery_ids:
                return {'claimed': 0, 'submitted': 0, 'retryable': 0, 'permanent_failed': 0}
            qs = qs.filter(id__in=delivery_ids)

        claimed = list(qs[:500])
        if not claimed:
            return {'claimed': 0, 'submitted': 0, 'retryable': 0, 'permanent_failed': 0}

        claimed_ids = [d.pk for d in claimed]
        NotificationDelivery.objects.filter(pk__in=claimed_ids).update(
            status=NotificationDelivery.STATUS_PROCESSING,
            attempt_count=F('attempt_count') + 1,
            updated_at=now,
        )

    deliveries = list(
        NotificationDelivery.objects.select_related('notification', 'device_token', 'device_token__user')
        .filter(pk__in=claimed_ids)
        .order_by('created_at', 'id')
    )

    stats = {'claimed': len(deliveries), 'submitted': 0, 'retryable': 0, 'permanent_failed': 0}
    submitted_for_receipt: list[int] = []

    for raw_chunk in _chunked(deliveries, EXPO_SEND_BATCH_SIZE):
        chunk: list[NotificationDelivery] = []
        now_guard = timezone.now()
        for d in raw_chunk:
            # Defense-in-depth: never send if token was concurrently reassigned or deactivated
            if not d.device_token.is_active or d.notification.user_id != d.device_token.user_id:
                d.status = NotificationDelivery.STATUS_FAILED_PERMANENT
                d.last_error_code = 'DeviceReassigned' if d.notification.user_id != d.device_token.user_id else 'TokenInactive'
                d.last_error_message = 'Push token ownership or active state changed before dispatch.'
                d.updated_at = now_guard
                d.save(update_fields=['status', 'last_error_code', 'last_error_message', 'updated_at'])
                stats['permanent_failed'] += 1
            else:
                chunk.append(d)

        if not chunk:
            continue

        messages = [build_expo_push_payload(d) for d in chunk]
        try:
            response_json = _post_expo_json('send', messages)
        except urllib.error.HTTPError as exc:
            err_body = ''
            try:
                err_body = exc.read().decode('utf-8', errors='replace')[:300]
            except Exception:
                pass
            retry_now = timezone.now()
            is_transient = exc.code in (408, 429) or exc.code >= 500
            for d in chunk:
                if is_transient:
                    _mark_retryable_or_permanent(d, f'HTTP_{exc.code}', f'Expo HTTP {exc.code}: {err_body}', retry_now)
                    if d.status == NotificationDelivery.STATUS_FAILED_RETRYABLE:
                        stats['retryable'] += 1
                    else:
                        stats['permanent_failed'] += 1
                else:
                    d.status = NotificationDelivery.STATUS_FAILED_PERMANENT
                    d.last_error_code = f'HTTP_{exc.code}'
                    d.last_error_message = f'Expo rejected batch HTTP {exc.code}: {err_body}'[:500]
                    d.save(update_fields=['status', 'last_error_code', 'last_error_message', 'updated_at'])
                    stats['permanent_failed'] += 1
            continue
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            # Ambiguous network/timeout errors may mean Expo accepted the request externally;
            # mark honestly as failed_retryable so pending devices recover while already-submitted
            # devices in earlier chunks are never retried.
            retry_now = timezone.now()
            for d in chunk:
                _mark_retryable_or_permanent(d, 'NetworkError', str(exc), retry_now)
                if d.status == NotificationDelivery.STATUS_FAILED_RETRYABLE:
                    stats['retryable'] += 1
                else:
                    stats['permanent_failed'] += 1
            continue

        tickets = response_json.get('data') if isinstance(response_json, dict) else None
        if not isinstance(tickets, list):
            retry_now = timezone.now()
            for d in chunk:
                _mark_retryable_or_permanent(d, 'MalformedResponse', 'Missing data list from Expo.', retry_now)
                if d.status == NotificationDelivery.STATUS_FAILED_RETRYABLE:
                    stats['retryable'] += 1
                else:
                    stats['permanent_failed'] += 1
            continue

        ticket_now = timezone.now()
        for idx, d in enumerate(chunk):
            if idx >= len(tickets) or not isinstance(tickets[idx], dict):
                _mark_retryable_or_permanent(d, 'MissingTicket', 'Expo ticket missing for item.', ticket_now)
                if d.status == NotificationDelivery.STATUS_FAILED_RETRYABLE:
                    stats['retryable'] += 1
                else:
                    stats['permanent_failed'] += 1
                continue

            ticket = tickets[idx]
            if ticket.get('status') == 'ok':
                ticket_id = str(ticket.get('id') or '').strip()[:128]
                if not ticket_id:
                    _mark_retryable_or_permanent(
                        d,
                        'MissingTicketId',
                        'Expo returned ok ticket without an ID.',
                        ticket_now,
                    )
                    if d.status == NotificationDelivery.STATUS_FAILED_RETRYABLE:
                        stats['retryable'] += 1
                    else:
                        stats['permanent_failed'] += 1
                    continue
                d.status = NotificationDelivery.STATUS_SUBMITTED
                d.expo_ticket_id = ticket_id
                d.submitted_at = ticket_now
                d.last_error_code = ''
                d.last_error_message = ''
                d.save(
                    update_fields=[
                        'status',
                        'expo_ticket_id',
                        'submitted_at',
                        'last_error_code',
                        'last_error_message',
                        'updated_at',
                    ]
                )
                PushDeviceToken.objects.filter(pk=d.device_token_id).update(last_used_at=ticket_now)
                submitted_for_receipt.append(d.pk)
                stats['submitted'] += 1
            else:
                details = ticket.get('details') if isinstance(ticket.get('details'), dict) else {}
                err_code = str(details.get('error') or 'ExpoError')[:64]
                err_msg = str(ticket.get('message') or err_code)[:500]
                if err_code == 'DeviceNotRegistered':
                    d.status = NotificationDelivery.STATUS_FAILED_PERMANENT
                    d.last_error_code = err_code
                    d.last_error_message = err_msg
                    d.save(update_fields=['status', 'last_error_code', 'last_error_message', 'updated_at'])
                    _deactivate_device_token(d.device_token_id, 'DeviceNotRegistered')
                    stats['permanent_failed'] += 1
                elif err_code in ('MessageTooBig', 'InvalidCredentials'):
                    d.status = NotificationDelivery.STATUS_FAILED_PERMANENT
                    d.last_error_code = err_code
                    d.last_error_message = err_msg
                    d.save(update_fields=['status', 'last_error_code', 'last_error_message', 'updated_at'])
                    stats['permanent_failed'] += 1
                else:
                    _mark_retryable_or_permanent(d, err_code, err_msg, ticket_now)
                    if d.status == NotificationDelivery.STATUS_FAILED_RETRYABLE:
                        stats['retryable'] += 1
                    else:
                        stats['permanent_failed'] += 1

    if submitted_for_receipt and not getattr(settings, 'CELERY_TASK_ALWAYS_EAGER', False):
        try:
            check_expo_push_receipts.apply_async(args=[submitted_for_receipt], countdown=RECEIPT_MIN_AGE_MINUTES * 60)
        except Exception as exc:
            logger.warning("Could not schedule delayed receipt check (%s); Beat poller will pick up.", exc)

    return stats


@shared_task(bind=True, autoretry_for=(OperationalError,), retry_backoff=True, max_retries=3)
def recover_pending_push_deliveries(self) -> dict:
    """
    Periodic Celery Beat recovery task:
    1. Releases stranded 'processing' deliveries older than STALE_PROCESSING_MINUTES.
    2. Dispatches due 'pending' and 'failed_retryable' NotificationDelivery rows.
    """
    now = timezone.now()
    stale_cutoff = now - timedelta(minutes=STALE_PROCESSING_MINUTES)

    # Cancel any mismatched deliveries left over from concurrent device token reassignments
    NotificationDelivery.objects.filter(
        status__in=(
            NotificationDelivery.STATUS_PENDING,
            NotificationDelivery.STATUS_FAILED_RETRYABLE,
            NotificationDelivery.STATUS_PROCESSING,
        )
    ).exclude(notification__user_id=F('device_token__user_id')).update(
        status=NotificationDelivery.STATUS_FAILED_PERMANENT,
        last_error_code='DeviceReassigned',
        last_error_message='Device push token belongs to a different user.',
        updated_at=now,
    )

    stale_deliveries = list(
        NotificationDelivery.objects.filter(
            status=NotificationDelivery.STATUS_PROCESSING,
            updated_at__lte=stale_cutoff,
            notification__user_id=F('device_token__user_id'),
        )
    )
    released = 0
    expired_processing = 0
    for d in stale_deliveries:
        if d.attempt_count >= MAX_PUSH_ATTEMPTS:
            d.status = NotificationDelivery.STATUS_FAILED_PERMANENT
            d.last_error_code = 'ProcessingTimeout'
            d.last_error_message = 'Worker lease expired after max attempts.'
            expired_processing += 1
        else:
            d.status = NotificationDelivery.STATUS_FAILED_RETRYABLE
            d.next_attempt_at = now
            d.last_error_code = 'ProcessingLeaseExpired'
            d.last_error_message = 'Recovered after stale worker lease.'
            released += 1
        d.save(update_fields=['status', 'next_attempt_at', 'last_error_code', 'last_error_message', 'updated_at'])

    due_ids = list(
        NotificationDelivery.objects.filter(
            status__in=(
                NotificationDelivery.STATUS_PENDING,
                NotificationDelivery.STATUS_FAILED_RETRYABLE,
            ),
            next_attempt_at__lte=now,
            device_token__is_active=True,
            device_token__user__is_active=True,
            device_token__user__is_staff=False,
            device_token__user__user_type__in=('buyer', 'farmer'),
            notification__user_id=F('device_token__user_id'),
        )
        .order_by('created_at', 'id')
        .values_list('id', flat=True)[:500]
    )

    enqueued_batches = 0
    for id_chunk in _chunked(due_ids, EXPO_SEND_BATCH_SIZE):
        deliver_pending_push_notifications.delay(id_chunk)
        enqueued_batches += 1

    return {
        'released_stale': released,
        'expired_stale': expired_processing,
        'due_count': len(due_ids),
        'enqueued_batches': enqueued_batches,
    }


@shared_task(bind=True, autoretry_for=(OperationalError,), retry_backoff=True, max_retries=3)
def check_expo_push_receipts(self, delivery_ids: list[int] | None = None) -> dict:
    """
    Poll Expo getReceipts for 'submitted' deliveries.
    - 'ok' receipt -> 'delivered'
    - permanent receipt error ('DeviceNotRegistered', etc.) -> 'failed_permanent' (+ deactivate token)
    - missing receipt after RECEIPT_EXPIRY_HOURS (24h) -> 'receipt_expired' (never falsely 'delivered')
    """
    if not getattr(settings, 'EXPO_PUSH_ENABLED', True):
        return {'checked': 0, 'delivered': 0, 'failed_permanent': 0, 'receipt_expired': 0}

    now = timezone.now()
    expiry_cutoff = now - timedelta(hours=RECEIPT_EXPIRY_HOURS)

    # Clean up any legacy/stranded submitted rows missing ticket IDs once past receipt expiry window
    NotificationDelivery.objects.filter(
        status=NotificationDelivery.STATUS_SUBMITTED,
        expo_ticket_id='',
    ).filter(
        Q(submitted_at__lte=expiry_cutoff) | Q(submitted_at__isnull=True, created_at__lte=expiry_cutoff)
    ).update(
        status=NotificationDelivery.STATUS_RECEIPT_EXPIRED,
        receipt_checked_at=now,
        last_error_code='MissingTicketId',
        last_error_message='Submitted delivery lacked an Expo ticket ID.',
        updated_at=now,
    )

    qs = (
        NotificationDelivery.objects.select_related('notification', 'device_token')
        .filter(status=NotificationDelivery.STATUS_SUBMITTED)
        .exclude(expo_ticket_id='')
        .order_by('submitted_at', 'id')
    )
    if delivery_ids is not None:
        qs = qs.filter(id__in=delivery_ids)
    else:
        min_age_cutoff = now - timedelta(minutes=RECEIPT_MIN_AGE_MINUTES)
        qs = qs.filter(submitted_at__lte=min_age_cutoff)

    candidates = list(qs[:EXPO_RECEIPT_BATCH_SIZE])
    if not candidates:
        return {'checked': 0, 'delivered': 0, 'failed_permanent': 0, 'receipt_expired': 0}

    stats = {'checked': len(candidates), 'delivered': 0, 'failed_permanent': 0, 'receipt_expired': 0}

    for chunk in _chunked(candidates, EXPO_RECEIPT_BATCH_SIZE):
        ticket_ids = [d.expo_ticket_id for d in chunk]
        try:
            response_json = _post_expo_json('getReceipts', {'ids': ticket_ids})
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            logger.warning("Failed to poll Expo push receipts (%s).", exc)
            continue

        receipts_map = response_json.get('data') if isinstance(response_json, dict) else None
        if not isinstance(receipts_map, dict):
            continue

        check_now = timezone.now()
        for d in chunk:
            receipt = receipts_map.get(d.expo_ticket_id)
            if not isinstance(receipt, dict):
                if d.submitted_at and d.submitted_at <= expiry_cutoff:
                    d.status = NotificationDelivery.STATUS_RECEIPT_EXPIRED
                    d.receipt_checked_at = check_now
                    d.last_error_code = 'ReceiptExpired'
                    d.last_error_message = 'Expo receipt unavailable after 24 hours; delivery unknown.'
                    d.save(
                        update_fields=[
                            'status',
                            'receipt_checked_at',
                            'last_error_code',
                            'last_error_message',
                            'updated_at',
                        ]
                    )
                    stats['receipt_expired'] += 1
                else:
                    d.receipt_checked_at = check_now
                    d.save(update_fields=['receipt_checked_at', 'updated_at'])
                continue

            if receipt.get('status') == 'ok':
                if d.notification.user_id != d.device_token.user_id:
                    d.status = NotificationDelivery.STATUS_FAILED_PERMANENT
                    d.last_error_code = 'DeviceReassigned'
                    d.last_error_message = 'Device token reassigned after push submission.'
                else:
                    d.status = NotificationDelivery.STATUS_DELIVERED
                    d.last_error_code = ''
                    d.last_error_message = ''
                    stats['delivered'] += 1
                d.receipt_checked_at = check_now
                d.save(
                    update_fields=[
                        'status',
                        'receipt_checked_at',
                        'last_error_code',
                        'last_error_message',
                        'updated_at',
                    ]
                )
            else:
                details = receipt.get('details') if isinstance(receipt.get('details'), dict) else {}
                err_code = str(details.get('error') or 'ReceiptError')[:64]
                err_msg = str(receipt.get('message') or err_code)[:500]
                d.status = NotificationDelivery.STATUS_FAILED_PERMANENT
                d.receipt_checked_at = check_now
                d.last_error_code = err_code
                d.last_error_message = err_msg
                d.save(
                    update_fields=[
                        'status',
                        'receipt_checked_at',
                        'last_error_code',
                        'last_error_message',
                        'updated_at',
                    ]
                )
                # Only deactivate token if it still belongs to the same user whose push failed
                if err_code == 'DeviceNotRegistered' and d.notification.user_id == d.device_token.user_id:
                    _deactivate_device_token(d.device_token_id, 'Receipt:DeviceNotRegistered')
                stats['failed_permanent'] += 1

    return stats


@shared_task(name='notifications.tasks.send_abandoned_cart_reminders')
def send_abandoned_cart_reminders(stale_hours: int = 24) -> int:
    """Send at most one daily reminder to Buyers with stale items left in cart (P7-RET-01)."""
    from zoneinfo import ZoneInfo
    from django.db.models import Count
    from orders.models import CartItem
    from services.notification_service import NotificationService
    from .models import UserNotificationPreference

    now = timezone.now()
    cutoff = now - timedelta(hours=max(1, int(stale_hours)))
    ist_date = timezone.localdate(now, timezone=ZoneInfo('Asia/Kolkata')).isoformat()

    stale_buyers = (
        CartItem.objects.filter(
            added_at__lte=cutoff,
            cart__buyer__is_active=True,
            cart__buyer__deleted_at__isnull=True,
            cart__buyer__user_type='buyer',
        )
        .values('cart__buyer_id')
        .annotate(item_count=Count('id'))
    )
    buyer_counts = {row['cart__buyer_id']: row['item_count'] for row in stale_buyers}
    if not buyer_counts:
        return 0

    opted_out = set(
        UserNotificationPreference.objects.filter(
            user_id__in=list(buyer_counts.keys()),
            cart_reminders=False,
        ).values_list('user_id', flat=True)
    )
    entries = []
    for buyer_id, cnt in buyer_counts.items():
        if buyer_id in opted_out:
            continue
        entries.append({
            'user_id': buyer_id,
            'notification_type': 'buyer_alert',
            'title': 'Items Waiting in Your Farmket Cart',
            'message': f'You have {cnt} fresh produce item(s) saved in your cart when you are ready to checkout.',
            'data': {'kind': 'cart_reminder', 'item_count': cnt},
            'dedupe_key': f'cart_nudge:{buyer_id}:{ist_date}',
        })
    if not entries:
        return 0
    created = NotificationService.notify_users_bulk(entries)
    return len(created)
