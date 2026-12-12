from decimal import Decimal, InvalidOperation
from django.db import transaction
from rest_framework.exceptions import ValidationError


def _parse_positive_decimal(raw_quantity) -> Decimal:
    try:
        qty = Decimal(str(raw_quantity))
    except (InvalidOperation, TypeError, ValueError):
        raise ValidationError({'detail': 'Invalid quantity value.'})
    if qty <= 0:
        raise ValidationError({'detail': 'Quantity must be greater than 0'})
    return qty


class ProductService:
    @staticmethod
    @transaction.atomic
    def reserve_crop(user, product, quantity_requested, expected_delivery_date=None):
        from crops.models import CropGrowth, CropReservation

        active = product.active_crop_growth
        if not active:
            raise ValidationError({'detail': 'No active crop growth'})

        growth = CropGrowth.objects.select_for_update().select_related('farmer').get(pk=active.pk)

        if hasattr(user, 'is_farmer') and user.is_farmer and user == growth.farmer:
            raise ValidationError({'detail': 'Farmers cannot reserve their own crops'})

        if growth.is_within_prebook_cutoff():
            raise ValidationError({
                'detail': (
                    f"Pre-booking closed {growth.prebook_cutoff_days} day(s) before harvest "
                    f"({growth.prebook_closes_on})."
                )
            })

        qty = _parse_positive_decimal(quantity_requested)
        if qty > growth.available_quantity:
            raise ValidationError({'detail': 'Requested quantity exceeds available quantity'})

        reservation = CropReservation.objects.create(
            buyer=user,
            crop_growth=growth,
            quantity_reserved=qty,
            expected_delivery_date=expected_delivery_date or growth.expected_harvest_date,
        )

        growth.available_quantity -= qty
        growth.save(update_fields=['available_quantity', 'last_updated'])
        return reservation

    @staticmethod
    def waitlist_crop(user, product, quantity_requested):
        from crops.models import Waitlist

        growth = product.active_crop_growth
        if not growth:
            raise ValidationError({'detail': 'No active crop growth'})

        qty = _parse_positive_decimal(quantity_requested)

        waitlist, created = Waitlist.objects.get_or_create(
            buyer=user,
            crop_growth=growth,
            defaults={'quantity': qty, 'notified': False, 'notified_at': None},
        )
        if not created:
            waitlist.quantity = qty
            waitlist.notified = False
            waitlist.notified_at = None
            waitlist.save(update_fields=['quantity', 'notified', 'notified_at'])
        return waitlist
