from datetime import datetime, time, timedelta
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from django.core.exceptions import PermissionDenied
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.exceptions import ValidationError

from accounts.permissions import is_admin_user
from orders.models import DeliverySlot, Order, OrderItem, OrderItemShipmentEvent
from services.notification_service import NotificationService

IST_TZ = ZoneInfo('Asia/Kolkata')

DEFAULT_IST_WINDOWS = (
    ('morning', 'Morning', time(7, 0), time(10, 0)),
    ('afternoon', 'Afternoon', time(12, 0), time(15, 0)),
    ('evening', 'Evening', time(17, 0), time(20, 0)),
)


def validate_safe_tracking_url(raw_url: str | None) -> str:
    """Allow strictly http:// or https:// tracking URLs with a valid hostname."""
    cleaned = (raw_url or '').strip()
    if not cleaned:
        return ''
    if len(cleaned) > 500:
        raise ValidationError('Tracking URL must be 500 characters or fewer.')
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in ('http', 'https') or not parsed.netloc:
        raise ValidationError('Tracking URL must start with http:// or https:// and include a valid host.')
    return cleaned


def get_slot_start_datetime_ist(slot: DeliverySlot) -> datetime:
    return datetime.combine(slot.slot_date, slot.start_time, tzinfo=IST_TZ)


def get_slot_cutoff_datetime_ist(slot: DeliverySlot) -> datetime:
    return get_slot_start_datetime_ist(slot) - timedelta(hours=int(slot.cutoff_hours or 0))


def is_slot_expired(slot: DeliverySlot, now_utc: datetime | None = None) -> bool:
    ref = (now_utc or timezone.now()).astimezone(IST_TZ)
    return ref >= get_slot_cutoff_datetime_ist(slot)


class DeliverySlotService:
    """
    Atomic IST delivery-slot scheduling and per-item shipment tracking engine (P8-LOG-01 / FR-044).
    Capacity counts Orders (one slot per order regardless of farmers/items).
    """

    @staticmethod
    def generate_default_slots(
        *,
        days: int = 7,
        capacity: int = 20,
        cutoff_hours: int = 2,
        start_date=None,
    ) -> dict:
        if days < 1 or days > 30:
            raise ValidationError('days must be between 1 and 30.')
        if capacity < 1:
            raise ValidationError('capacity must be at least 1.')
        if cutoff_hours < 0 or cutoff_hours > 72:
            raise ValidationError('cutoff_hours must be between 0 and 72.')

        base_date = start_date or timezone.now().astimezone(IST_TZ).date()
        created = 0
        skipped = 0
        for offset in range(days):
            target_date = base_date + timedelta(days=offset)
            for window_code, label, start_t, end_t in DEFAULT_IST_WINDOWS:
                try:
                    _, was_created = DeliverySlot.objects.get_or_create(
                        slot_date=target_date,
                        start_time=start_t,
                        end_time=end_t,
                        defaults={
                            'window_code': window_code,
                            'label': label,
                            'capacity': capacity,
                            'cutoff_hours': cutoff_hours,
                            'is_active': True,
                        },
                    )
                    if was_created:
                        created += 1
                    else:
                        skipped += 1
                except IntegrityError:
                    skipped += 1
        return {'created': created, 'skipped': skipped, 'days': days}

    @staticmethod
    def reserve_slot_for_order(slot_id: int) -> DeliverySlot:
        """
        MUST be called inside @transaction.atomic().
        Locks the slot row with select_for_update(), enforces active, IST cutoff,
        and capacity invariants, and atomically increments reserved_count.
        """
        slot = DeliverySlot.objects.select_for_update().filter(pk=slot_id).first()
        if not slot:
            raise ValidationError({'delivery_slot_id': 'Selected delivery slot does not exist.'})
        if not slot.is_active:
            raise ValidationError({'delivery_slot_id': 'Selected delivery slot is no longer active.'})
        if is_slot_expired(slot):
            raise ValidationError(
                {'delivery_slot_id': 'The booking cutoff for this delivery slot has passed.'}
            )
        if slot.reserved_count >= slot.capacity:
            raise ValidationError({'delivery_slot_id': 'Selected delivery slot is fully booked.'})

        updated = DeliverySlot.objects.filter(
            pk=slot.pk,
            reserved_count__lt=F('capacity'),
            is_active=True,
        ).update(reserved_count=F('reserved_count') + 1)
        if not updated:
            raise ValidationError({'delivery_slot_id': 'Selected delivery slot is no longer available.'})

        slot.refresh_from_db()
        return slot

    @staticmethod
    def snapshot_slot_fields(slot: DeliverySlot) -> dict:
        return {
            'delivery_slot': slot,
            'delivery_slot_date': slot.slot_date,
            'delivery_slot_window_code': slot.window_code,
            'delivery_slot_label': slot.label,
            'delivery_slot_start_time': slot.start_time,
            'delivery_slot_end_time': slot.end_time,
            'delivery_slot_released': False,
        }

    @staticmethod
    def release_slot_for_order(order: Order) -> bool:
        """
        MUST be called inside @transaction.atomic() with order locked via select_for_update().
        Releases reserved capacity EXACTLY ONCE when an entire order is cancelled.
        Never decrements below 0.
        """
        if order.status != 'cancelled' or not order.delivery_slot_id or order.delivery_slot_released:
            return False

        # Atomically flip release flag first on the locked order row
        order.delivery_slot_released = True
        order.save(update_fields=['delivery_slot_released', 'updated_at'])

        slot = DeliverySlot.objects.select_for_update().filter(pk=order.delivery_slot_id).first()
        if slot and slot.reserved_count > 0:
            DeliverySlot.objects.filter(
                pk=slot.pk,
                reserved_count__gt=0,
            ).update(reserved_count=F('reserved_count') - 1)
            return True
        return False

    @staticmethod
    def extract_shipment_payload(raw_data: dict | None) -> dict:
        """Extract and validate optional shipment metadata fields."""
        if not raw_data:
            return {}
        payload: dict = {}

        if 'courier_name' in raw_data:
            courier = str(raw_data.get('courier_name') or '').strip()
            if len(courier) > 80:
                raise ValidationError('Courier name must be 80 characters or fewer.')
            payload['courier_name'] = courier

        if 'tracking_number' in raw_data:
            tracking_no = str(raw_data.get('tracking_number') or '').strip()
            if len(tracking_no) > 120:
                raise ValidationError('Tracking number must be 120 characters or fewer.')
            payload['tracking_number'] = tracking_no

        if 'tracking_url' in raw_data:
            payload['tracking_url'] = validate_safe_tracking_url(raw_data.get('tracking_url'))

        if 'shipment_notes' in raw_data:
            notes = str(raw_data.get('shipment_notes') or '').strip()
            if len(notes) > 1000:
                raise ValidationError('Shipment notes must be 1000 characters or fewer.')
            payload['shipment_notes'] = notes

        if 'estimated_delivery_at' in raw_data:
            raw_eta = raw_data.get('estimated_delivery_at')
            if raw_eta in (None, ''):
                payload['estimated_delivery_at'] = None
            else:
                parsed = parse_datetime(str(raw_eta).strip())
                if parsed is None:
                    raise ValidationError('estimated_delivery_at must be a valid ISO-8601 datetime.')
                if timezone.is_naive(parsed):
                    parsed = parsed.replace(tzinfo=IST_TZ)
                payload['estimated_delivery_at'] = parsed

        return payload

    @staticmethod
    def record_shipment_event(
        *,
        item: OrderItem,
        event_type: str,
        actor,
        note: str = '',
    ) -> OrderItemShipmentEvent:
        return OrderItemShipmentEvent.objects.create(
            order_item=item,
            event_type=event_type,
            status_snapshot=item.status,
            courier_name=item.courier_name or '',
            tracking_number=item.tracking_number or '',
            tracking_url=item.tracking_url or '',
            note=(note or '').strip(),
            updated_by=actor if (actor and getattr(actor, 'pk', None)) else None,
        )

    @staticmethod
    @transaction.atomic
    def update_item_shipment(item_id: int, raw_data: dict, actor) -> OrderItem:
        """
        Allow owning Farmer or Web Admin to update courier/tracking/ETA/notes
        on 'processing' or 'shipped' items without altering OrderItem.status.
        """
        item = (
            OrderItem.objects.select_for_update(of=('self',))
            .select_related('order', 'order__buyer', 'product', 'farmer')
            .filter(pk=item_id)
            .first()
        )
        if not item:
            raise LookupError('Order item not found.')

        if not is_admin_user(actor) and item.farmer_id != actor.id:
            raise PermissionDenied('Only the farmer fulfilling this item or an administrator can update shipment info.')

        if item.status not in ('processing', 'shipped'):
            raise ValidationError(
                'Shipment tracking can only be updated while an item is processing or shipped.'
            )

        payload = DeliverySlotService.extract_shipment_payload(raw_data)
        if not payload:
            raise ValidationError('Provide at least one shipment field to update.')

        tracking_changed = False
        update_fields = []
        for field, value in payload.items():
            if getattr(item, field) != value:
                if field in ('courier_name', 'tracking_number', 'tracking_url', 'estimated_delivery_at'):
                    tracking_changed = True
                setattr(item, field, value)
                update_fields.append(field)

        if update_fields:
            item.save(update_fields=update_fields)

        note_text = payload.get('shipment_notes', '')
        event = DeliverySlotService.record_shipment_event(
            item=item,
            event_type='dispatch_info_updated' if tracking_changed else 'in_transit_note',
            actor=actor,
            note=note_text,
        )

        if tracking_changed and item.order.buyer_id != actor.id:
            details_parts = []
            if item.courier_name:
                details_parts.append(item.courier_name)
            if item.tracking_number:
                details_parts.append(f'Tracking #{item.tracking_number}')
            suffix = f" ({' · '.join(details_parts)})" if details_parts else ''
            NotificationService.notify_user(
                user=item.order.buyer,
                notification_type='order_update',
                title=f"Tracking Updated: {item.product.name}",
                message=(
                    f"Shipment tracking for {item.product.name} in order "
                    f"{item.order.order_number} was updated{suffix}."
                ),
                content_object=item.order,
                data={
                    'kind': 'shipment_updated',
                    'order_id': item.order_id,
                    'item_id': item.id,
                    'courier_name': item.courier_name,
                    'tracking_number': item.tracking_number,
                    'status': item.status,
                },
                dedupe_key=f'item_{item.id}_shipment_{event.id}',
            )

        return item
