from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from .models import CropGrowth, CropStageHistory, CropReservation, CropFollower
from services.notification_service import NotificationService


@receiver(pre_save, sender=CropGrowth)
def track_stage_change(sender, instance, **kwargs):
    if instance.pk:
        try:
            old_instance = CropGrowth.objects.get(pk=instance.pk)
            if old_instance.stage != instance.stage:
                instance._previous_stage = old_instance.stage
                instance._stage_changed = True
        except CropGrowth.DoesNotExist:
            pass


@receiver(post_save, sender=CropGrowth)
def process_stage_change(sender, instance, created, **kwargs):
    if getattr(instance, '_stage_changed', False) or created:
        previous_stage = getattr(instance, '_previous_stage', None)

        # 1. Create history record
        CropStageHistory.objects.create(
            crop_growth=instance,
            previous_stage=previous_stage,
            current_stage=instance.stage,
            updated_by=getattr(instance, '_updated_by', instance.farmer),
            remarks=getattr(instance, '_stage_remarks', ''),
        )

        # 2. Notify followers if stage changed (via NotificationService on_commit)
        if not created and previous_stage:
            followers = list(instance.followers.select_related('buyer').all())
            if not followers:
                return
            crop_name = instance.product.name if instance.product else 'Crop'
            base_data = {
                'kind': 'crop_stage',
                'crop_growth_id': instance.pk,
                'product_id': instance.product_id,
                'product_slug': instance.product.slug if instance.product else None,
                'status': instance.stage,
            }
            entries = [
                {
                    'user': follower.buyer,
                    'notification_type': 'buyer_alert',
                    'title': f"Crop Stage Updated: {crop_name}",
                    'message': f"The stage changed from {previous_stage} to {instance.stage}.",
                    'content_object': instance,
                    'data': base_data,
                }
                for follower in followers
            ]
            if instance.stage in ['NEAR_HARVEST', 'HARVESTED']:
                for follower in followers:
                    entries.append(
                        {
                            'user': follower.buyer,
                            'notification_type': 'buyer_alert',
                            'title': f"Harvest Alert: {crop_name}",
                            'message': f"The crop is now {instance.get_stage_display()}!",
                            'content_object': instance,
                            'data': {**base_data, 'kind': 'harvest_alert'},
                        }
                    )
            NotificationService.notify_users_bulk(entries)


@receiver(pre_save, sender=CropReservation)
def track_reservation_status(sender, instance, **kwargs):
    if instance.pk:
        try:
            old_instance = CropReservation.objects.get(pk=instance.pk)
            if old_instance.reservation_status != instance.reservation_status:
                instance._status_changed = True
        except CropReservation.DoesNotExist:
            pass


@receiver(post_save, sender=CropReservation)
def notify_reservation_status(sender, instance, created, **kwargs):
    if getattr(instance, '_skip_reservation_notification', False):
        return

    res_data = {
        'kind': 'reservation',
        'reservation_id': instance.id,
        'order_id': instance.order_id,
        'crop_growth_id': instance.crop_growth_id,
        'status': instance.reservation_status,
    }
    if created:
        # Cart checkout creates CONFIRMED reservations linked to an Order; OrderService sends the order alerts.
        if instance.order_id is not None:
            return
        NotificationService.notify_user(
            user=instance.crop_growth.farmer,
            notification_type='system',
            title='New Pre-Booking Request',
            message=(
                f"{instance.buyer.username} wants to reserve "
                f"{instance.quantity_reserved} of {instance.crop_growth.product.name}."
            ),
            content_object=instance,
            data=res_data,
            dedupe_key=f'res_{instance.id}_created_u{instance.crop_growth.farmer_id}',
        )
    elif getattr(instance, '_status_changed', False):
        NotificationService.notify_user(
            user=instance.buyer,
            notification_type='system',
            title='Reservation Status Updated',
            message=(
                f"Your reservation for {instance.crop_growth.product.name} "
                f"is now {instance.get_reservation_status_display()}."
            ),
            content_object=instance,
            data=res_data,
            dedupe_key=f'res_{instance.id}_status_{instance.reservation_status}_u{instance.buyer_id}',
        )
