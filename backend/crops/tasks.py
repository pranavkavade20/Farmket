import logging
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from celery import shared_task
from django.contrib.contenttypes.models import ContentType
from django.db import OperationalError, transaction
from django.db.models import Sum
from django.utils import timezone

from notifications.models import Notification
from services.notification_service import NotificationService
from .models import CropGrowth, CropReservation, Waitlist

logger = logging.getLogger(__name__)
IST_TZ = ZoneInfo('Asia/Kolkata')
WAITLIST_OFFER_TTL_HOURS = 24


@shared_task(bind=True, autoretry_for=(OperationalError,), retry_backoff=True, max_retries=3)
def check_upcoming_harvests(self):
    """
    Send idempotent harvest reminders (7d, 3d, 0d to farmers; 7d to followers)
    evaluated against the current Asia/Kolkata calendar date.
    """
    today = timezone.localdate(timezone=IST_TZ)
    day_start = datetime.combine(today, time.min, tzinfo=IST_TZ)
    day_end = day_start + timedelta(days=1)
    target_dates = [today, today + timedelta(days=3), today + timedelta(days=7)]

    crop_ct = ContentType.objects.get_for_model(CropGrowth)
    candidate_ids = list(
        CropGrowth.objects.exclude(stage='HARVESTED')
        .filter(expected_harvest_date__in=target_dates)
        .values_list('id', flat=True)
    )

    created_count = 0
    for crop_id in candidate_ids:
        with transaction.atomic():
            crop = (
                CropGrowth.objects.select_for_update()
                .filter(pk=crop_id)
                .exclude(stage='HARVESTED')
                .first()
            )
            if not crop:
                continue

            days_remaining = (crop.expected_harvest_date - today).days
            crop_name = crop.product.name if crop.product else 'Crop'

            if days_remaining in (7, 3, 0):
                if days_remaining == 0:
                    farmer_title = f"Harvest Day: {crop_name}"
                    farmer_message = "Today is the expected harvest day!"
                else:
                    farmer_title = f"Harvest Approaching: {crop_name}"
                    farmer_message = f"You have an upcoming harvest in {days_remaining} days."

                already_sent = Notification.objects.filter(
                    user=crop.farmer,
                    notification_type='harvest_reminder',
                    content_type=crop_ct,
                    object_id=crop.pk,
                    title=farmer_title,
                    message=farmer_message,
                    created_at__gte=day_start,
                    created_at__lt=day_end,
                ).exists()
                from notifications.models import UserNotificationPreference
                farmer_opted_out = UserNotificationPreference.objects.filter(
                    user_id=crop.farmer_id,
                    harvest_reminders=False,
                ).exists()
                if not already_sent and not farmer_opted_out:
                    NotificationService.notify_user(
                        user=crop.farmer,
                        notification_type='harvest_reminder',
                        title=farmer_title,
                        message=farmer_message,
                        content_type=crop_ct,
                        object_id=crop.pk,
                        data={
                            'kind': 'harvest_reminder',
                            'crop_growth_id': crop.pk,
                            'days_remaining': days_remaining,
                        },
                        dedupe_key=f'harvest_{crop.pk}_d{days_remaining}_{today.isoformat()}_u{crop.farmer_id}',
                    )
                    created_count += 1

            if days_remaining == 7:
                buyer_title = f"Harvest in 7 Days: {crop_name}"
                buyer_message = (
                    "The crop you follow is expected to be harvested in 7 days. "
                    "Be ready to order!"
                )
                followers = crop.followers.select_related('buyer').all()
                for follower in followers:
                    already_sent_buyer = Notification.objects.filter(
                        user=follower.buyer,
                        notification_type='buyer_alert',
                        content_type=crop_ct,
                        object_id=crop.pk,
                        title=buyer_title,
                        message=buyer_message,
                        created_at__gte=day_start,
                        created_at__lt=day_end,
                    ).exists()
                    if not already_sent_buyer and not UserNotificationPreference.objects.filter(
                        user_id=follower.buyer_id,
                        harvest_reminders=False,
                    ).exists():
                        NotificationService.notify_user(
                            user=follower.buyer,
                            notification_type='buyer_alert',
                            title=buyer_title,
                            message=buyer_message,
                            content_type=crop_ct,
                            object_id=crop.pk,
                            data={
                                'kind': 'harvest_reminder',
                                'crop_growth_id': crop.pk,
                                'days_remaining': 7,
                            },
                            dedupe_key=f'harvest_follow_{crop.pk}_d7_{today.isoformat()}_u{follower.buyer_id}',
                        )
                        created_count += 1

    return created_count


@shared_task(bind=True, autoretry_for=(OperationalError,), retry_backoff=True, max_retries=3)
def notify_waitlist_for_crop(self, crop_growth_id: int) -> int:
    """
    Notify eligible unnotified waitlist buyers FIFO up to newly available capacity
    using row locks and in-app Notification records only.
    """
    from orders.models import OrderItem
    from products.models import Product

    now = timezone.now()
    offer_window_start = now - timedelta(hours=WAITLIST_OFFER_TTL_HOURS)

    with transaction.atomic():
        crop = (
            CropGrowth.objects.select_for_update()
            .filter(pk=crop_growth_id)
            .first()
        )
        if not crop:
            return 0

        product = None
        if crop.product_id:
            product = Product.objects.select_for_update().filter(pk=crop.product_id).first()

        if crop.stage == 'HARVESTED':
            if not product or not product.is_available:
                return 0
            current_capacity = Decimal(str(product.stock_quantity or 0))
        else:
            current_capacity = Decimal(str(crop.available_quantity or 0))

        if current_capacity <= 0:
            return 0

        all_entries = list(
            Waitlist.objects.select_for_update()
            .filter(crop_growth=crop)
            .order_by('created_at', 'id')
        )
        pending_entries = [entry for entry in all_entries if not entry.notified]
        if not pending_entries:
            return 0

        # Account for active recently notified offers so partial/repeated triggers do not over-promise
        recent_notified = [
            entry
            for entry in all_entries
            if entry.notified and entry.notified_at and entry.notified_at >= offer_window_start
        ]
        unredeemed = Decimal('0.00')
        if recent_notified:
            notified_sum = sum(
                (Decimal(str(entry.quantity or 0)) for entry in recent_notified),
                Decimal('0.00'),
            )
            earliest_notified_at = min(entry.notified_at for entry in recent_notified)
            reserved_since = (
                CropReservation.objects.filter(
                    crop_growth=crop,
                    reserved_at__gte=earliest_notified_at,
                ).aggregate(total=Sum('quantity_reserved'))['total']
                or Decimal('0.00')
            )
            ready_ordered_since = Decimal('0.00')
            if crop.stage == 'HARVESTED' and product:
                ready_ordered_since = (
                    OrderItem.objects.filter(
                        product=product,
                        is_prebooking=False,
                        order__created_at__gte=earliest_notified_at,
                    ).aggregate(total=Sum('quantity'))['total']
                    or Decimal('0.00')
                )
            consumed = Decimal(str(reserved_since)) + Decimal(str(ready_ordered_since))
            unredeemed = max(Decimal('0.00'), notified_sum - consumed)

        remaining_capacity = max(Decimal('0.00'), current_capacity - unredeemed)
        if remaining_capacity <= 0:
            return 0

        crop_ct = ContentType.objects.get_for_model(CropGrowth)
        crop_name = product.name if product else 'Crop'
        unit = product.unit if product else 'kg'

        notified_ids = []
        notification_entries = []
        for entry in pending_entries:
            requested_qty = Decimal(str(entry.quantity or 0))
            if requested_qty <= 0 or requested_qty > remaining_capacity:
                continue

            remaining_capacity -= requested_qty
            notified_ids.append(entry.pk)
            notification_entries.append(
                {
                    'user_id': entry.buyer_id,
                    'notification_type': 'buyer_alert',
                    'title': f"Waitlist Stock Available: {crop_name}",
                    'message': (
                        f"{crop_name} now has capacity available for your waitlisted "
                        f"request of {requested_qty.normalize()} {unit}."
                    ),
                    'content_type': crop_ct,
                    'object_id': crop.pk,
                    'data': {
                        'kind': 'waitlist',
                        'crop_growth_id': crop.pk,
                        'product_id': product.pk if product else None,
                        'product_slug': product.slug if product else None,
                    },
                }
            )
            if remaining_capacity <= 0:
                break

        if not notified_ids:
            return 0

        Waitlist.objects.filter(pk__in=notified_ids, notified=False).update(
            notified=True,
            notified_at=now,
        )
        NotificationService.notify_users_bulk(notification_entries)
        return len(notified_ids)


def schedule_waitlist_notification(crop_growth_id: int | None) -> None:
    """
    Dispatch notify_waitlist_for_crop asynchronously only after the enclosing DB transaction commits.
    """
    if not crop_growth_id:
        return

    def _enqueue():
        try:
            notify_waitlist_for_crop.delay(crop_growth_id)
        except Exception as exc:
            logger.warning(
                "Could not enqueue waitlist notification task for crop %s (%s).",
                crop_growth_id,
                exc,
            )

    transaction.on_commit(_enqueue)
