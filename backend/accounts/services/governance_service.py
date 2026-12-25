import secrets
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import (
    APIException,
    PermissionDenied as DRFPermissionDenied,
    ValidationError as DRFValidationError,
)

from accounts.models import FarmerProfile
from accounts.permissions import is_admin_user
from accounts.services.audit_service import AdminAuditService
from accounts.services.auth_service import invalidate_user_sessions
from farmket.cache_utils import safe_cache_delete
from services.notification_service import NotificationService

PUBLIC_STATS_CACHE_KEY = 'farmket:public_stats:v1'

User = get_user_model()


class GovernanceConflictError(APIException):
    status_code = 409
    default_detail = 'Operation conflicts with the current resource state.'
    default_code = 'conflict'


class LastAdminProtectionError(GovernanceConflictError):
    status_code = 409
    default_detail = 'Cannot suspend the last active platform administrator.'
    default_code = 'last_active_admin'


def _validate_required_reason(raw_reason: str | None, field_name: str = 'reason') -> str:
    cleaned = (raw_reason or '').strip()
    if len(cleaned) < 5:
        raise DRFValidationError({
            field_name: 'A reason of at least 5 characters is required.'
        })
    if len(cleaned) > 500:
        raise DRFValidationError({
            field_name: 'Reason cannot exceed 500 characters.'
        })
    return cleaned


class GovernanceService:
    """
    Centralized transactional service for Web Admin user governance
    and farmer verification workflows.
    """

    @staticmethod
    def suspend_user(*, actor, target_user_id: int, reason: str, request=None) -> dict:
        cleaned_reason = _validate_required_reason(reason, field_name='reason')
        if target_user_id == actor.id:
            raise DRFValidationError({
                'detail': 'You cannot suspend your own administrator account.'
            })

        with transaction.atomic():
            # Lock all admin-capable rows (including inactive) in deterministic PK order
            # to prevent concurrent suspension races from removing the last active admin.
            locked_admins = list(
                User.objects.select_for_update()
                .filter(Q(user_type='admin') | Q(is_staff=True))
                .order_by('id')
            )
            admin_map = {u.id: u for u in locked_admins}
            target = admin_map.get(target_user_id)
            if target is None:
                target = User.objects.select_for_update().filter(pk=target_user_id).first()
                if target is None:
                    raise LookupError('User not found.')
                if is_admin_user(target):
                    # Defensive guard if user became admin concurrently before lock
                    locked_admins = list(
                        User.objects.select_for_update()
                        .filter(Q(user_type='admin') | Q(is_staff=True))
                        .order_by('id')
                    )
                    target = next((u for u in locked_admins if u.id == target_user_id), target)

            if target.id == actor.id:
                raise DRFValidationError({
                    'detail': 'You cannot suspend your own administrator account.'
                })
            if target.is_superuser:
                raise DRFPermissionDenied(
                    'Superuser accounts cannot be suspended via governance actions.'
                )
            if not target.is_active:
                raise GovernanceConflictError('User account is already suspended.')

            active_admins = [u for u in locked_admins if u.is_active]
            if target.user_type == 'admin':
                remaining_portal_admins = [
                    u for u in active_admins
                    if u.id != target.id and u.user_type == 'admin'
                ]
                if not remaining_portal_admins:
                    raise LastAdminProtectionError(
                        'Cannot suspend the last active Web Admin Portal administrator.'
                    )

            if is_admin_user(target):
                remaining_backend_admins = [
                    u for u in active_admins if u.id != target.id
                ]
                if not remaining_backend_admins:
                    raise LastAdminProtectionError(
                        'Cannot suspend the last active platform administrator.'
                    )

            target.is_active = False
            target.save(update_fields=['is_active', 'updated_at'])

            sessions_revoked = invalidate_user_sessions(target, disconnect_chat=True)

            audit_log = AdminAuditService.record(
                actor=actor,
                action='user.suspend',
                target_type='user',
                target_id=target.id,
                target_label=target.username,
                reason=cleaned_reason,
                metadata={
                    'previous_active': True,
                    'new_active': False,
                    'target_user_type': target.user_type,
                    'sessions_revoked': sessions_revoked,
                },
                request=request,
            )

            transaction.on_commit(lambda: safe_cache_delete(PUBLIC_STATS_CACHE_KEY))

        return {
            'user': target,
            'audit_log': audit_log,
            'sessions_revoked': sessions_revoked,
        }

    @staticmethod
    def reactivate_user(*, actor, target_user_id: int, reason: str = '', request=None) -> dict:
        cleaned_reason = (reason or '').strip()[:500]
        with transaction.atomic():
            target = User.objects.select_for_update().filter(pk=target_user_id).first()
            if target is None:
                raise LookupError('User not found.')
            if target.is_superuser:
                raise DRFPermissionDenied(
                    'Superuser accounts cannot be modified via governance actions.'
                )
            if target.is_active:
                raise GovernanceConflictError('User account is already active.')

            target.is_active = True
            target.save(update_fields=['is_active', 'updated_at'])

            audit_log = AdminAuditService.record(
                actor=actor,
                action='user.reactivate',
                target_type='user',
                target_id=target.id,
                target_label=target.username,
                reason=cleaned_reason,
                metadata={
                    'previous_active': False,
                    'new_active': True,
                    'target_user_type': target.user_type,
                },
                request=request,
            )

            transaction.on_commit(lambda: safe_cache_delete(PUBLIC_STATS_CACHE_KEY))

        return {
            'user': target,
            'audit_log': audit_log,
        }

    @staticmethod
    def verify_farmer(*, actor, farmer_profile_id: int, notes: str = '', request=None) -> dict:
        cleaned_notes = (notes or '').strip()[:500]
        with transaction.atomic():
            profile = FarmerProfile.objects.select_for_update().filter(pk=farmer_profile_id).first()
            if profile is None:
                raise LookupError('Farmer profile not found.')

            farmer_user = User.objects.select_for_update().get(pk=profile.user_id)
            if not farmer_user.is_active or farmer_user.user_type != 'farmer':
                raise GovernanceConflictError(
                    'Cannot verify an inactive or non-farmer account.'
                )
            if profile.verification_status == 'verified':
                raise GovernanceConflictError('Farmer profile is already verified.')

            previous_status = profile.verification_status
            now = timezone.now()
            profile.verification_status = 'verified'
            profile.verification_notes = cleaned_notes
            profile.verified_at = now
            profile.verified_by = actor
            profile.save(
                update_fields=[
                    'verification_status',
                    'verification_notes',
                    'verified_at',
                    'verified_by',
                ]
            )

            audit_log = AdminAuditService.record(
                actor=actor,
                action='farmer.verify',
                target_type='farmer_profile',
                target_id=profile.id,
                target_label=profile.farm_name or farmer_user.username,
                reason=cleaned_notes,
                metadata={
                    'previous_status': previous_status,
                    'new_status': 'verified',
                    'farmer_user_id': farmer_user.id,
                },
                request=request,
            )

            NotificationService.notify_user(
                user=farmer_user,
                notification_type='system',
                title='Farmket Verification Approved',
                message=(
                    f'Your farm profile "{profile.farm_name}" has been verified by Farmket.'
                    if profile.farm_name
                    else 'Your Farmket farmer profile has been verified.'
                ),
                content_object=profile,
                data={
                    'kind': 'farmer_profile',
                    'farmer_profile_id': profile.id,
                    'verification_status': 'verified',
                },
            )

            transaction.on_commit(lambda: safe_cache_delete(PUBLIC_STATS_CACHE_KEY))

        return {
            'profile': profile,
            'audit_log': audit_log,
        }

    @staticmethod
    def reject_farmer(*, actor, farmer_profile_id: int, reason: str, request=None) -> dict:
        cleaned_reason = _validate_required_reason(reason, field_name='reason')
        with transaction.atomic():
            profile = FarmerProfile.objects.select_for_update().filter(pk=farmer_profile_id).first()
            if profile is None:
                raise LookupError('Farmer profile not found.')

            farmer_user = User.objects.select_for_update().get(pk=profile.user_id)
            if profile.verification_status == 'rejected':
                raise GovernanceConflictError('Farmer verification is already rejected.')

            previous_status = profile.verification_status
            now = timezone.now()
            profile.verification_status = 'rejected'
            profile.verification_notes = cleaned_reason
            profile.verified_at = now
            profile.verified_by = actor
            profile.save(
                update_fields=[
                    'verification_status',
                    'verification_notes',
                    'verified_at',
                    'verified_by',
                ]
            )

            audit_log = AdminAuditService.record(
                actor=actor,
                action='farmer.reject',
                target_type='farmer_profile',
                target_id=profile.id,
                target_label=profile.farm_name or farmer_user.username,
                reason=cleaned_reason,
                metadata={
                    'previous_status': previous_status,
                    'new_status': 'rejected',
                    'farmer_user_id': farmer_user.id,
                },
                request=request,
            )

            NotificationService.notify_user(
                user=farmer_user,
                notification_type='system',
                title='Farmket Verification Update',
                message='Your farmer verification request requires updates. Review the verification notes in your profile.',
                content_object=profile,
                data={
                    'kind': 'farmer_profile',
                    'farmer_profile_id': profile.id,
                    'verification_status': 'rejected',
                },
            )

            transaction.on_commit(lambda: safe_cache_delete(PUBLIC_STATS_CACHE_KEY))

        return {
            'profile': profile,
            'audit_log': audit_log,
        }

    @staticmethod
    def self_delete_account(*, actor, password: str, confirmation: str, reason: str = '', request=None) -> dict:
        """
        Safely anonymize and deactivate a Buyer or Farmer account on verified user request
        while preserving financial ledgers, orders, invoices, reservations, and immutable audit logs.
        """
        if is_admin_user(actor) or getattr(actor, 'is_superuser', False):
            raise DRFPermissionDenied(
                'Administrator accounts cannot be deleted through self-service account deletion.'
            )

        if (confirmation or '').strip() != 'DELETE':
            raise DRFValidationError({
                'confirmation': 'Type DELETE to confirm permanent account deletion.'
            })

        cleaned_reason = (reason or '').strip()
        if len(cleaned_reason) > 500:
            raise DRFValidationError({'reason': 'Reason cannot exceed 500 characters.'})

        from crops.models import CropFollower, CropReservation, Waitlist
        from orders.models import Cart, Order, OrderItem, Refund
        from posts.models import Post
        from products.models import Product
        from accounts.models import BuyerProfile, PasswordHistory, SecurityToken

        old_avatar_storage = None
        old_avatar_name = ''

        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=actor.id)

            if is_admin_user(user) or user.is_superuser:
                raise DRFPermissionDenied(
                    'Administrator accounts cannot be deleted through self-service account deletion.'
                )

            if user.deleted_at is not None or not user.is_active:
                raise GovernanceConflictError('This account has already been deactivated or deleted.')

            if not user.check_password(password or ''):
                raise DRFValidationError({'password': 'Current password is incorrect.'})

            # Check buyer active/unsettled obligations
            has_buyer_active_order = Order.objects.filter(
                buyer=user,
                status__in=('pending', 'processing', 'shipped'),
            ).exists()
            has_buyer_unsettled_cod = Order.objects.filter(
                buyer=user,
                payment_method='cod',
                status='delivered',
                payment_status='cod_pending',
            ).exists()
            has_buyer_pending_refund = Refund.objects.filter(
                order__buyer=user,
                status__in=('pending', 'failed'),
            ).exists()
            has_buyer_reservation = CropReservation.objects.filter(
                buyer=user,
                reservation_status__in=('PENDING', 'CONFIRMED'),
            ).exists()

            if has_buyer_active_order or has_buyer_unsettled_cod or has_buyer_pending_refund or has_buyer_reservation:
                raise GovernanceConflictError(
                    'Cannot delete account while you have active orders, unsettled COD deliveries, '
                    'pending refunds, or active crop pre-bookings.'
                )

            # Check farmer active/unsettled obligations
            has_farmer_active_item = OrderItem.objects.filter(
                farmer=user,
                status__in=('pending', 'processing', 'shipped'),
            ).exists()
            has_farmer_uncollected_cod = OrderItem.objects.filter(
                farmer=user,
                status='delivered',
                cod_collected=False,
                order__payment_method='cod',
                order__payment_status__in=('cod_pending', 'unpaid'),
            ).exists()
            has_farmer_pending_refund = Refund.objects.filter(
                order__items__farmer=user,
                status__in=('pending', 'failed'),
            ).exists()
            has_farmer_reservation = CropReservation.objects.filter(
                crop_growth__farmer=user,
                reservation_status__in=('PENDING', 'CONFIRMED'),
            ).exists()

            if (
                has_farmer_active_item
                or has_farmer_uncollected_cod
                or has_farmer_pending_refund
                or has_farmer_reservation
            ):
                raise GovernanceConflictError(
                    'Cannot delete account while you have active orders to fulfill, '
                    'uncollected COD deliveries, pending refunds, or active crop reservations.'
                )

            user_id = user.id
            user_role = user.user_type

            if user.profile_picture and getattr(user.profile_picture, 'name', ''):
                old_avatar_storage = user.profile_picture.storage
                old_avatar_name = user.profile_picture.name
                user.profile_picture = None

            user.email = f'deleted_{user_id}_{secrets.token_hex(6)}@deleted.farmket.local'
            user.username = f'deleted_user_{user_id}_{secrets.token_hex(4)}'
            user.first_name = 'Deleted'
            user.last_name = 'User'
            user.phone_number = ''
            user.address = ''
            user.is_active = False
            user.is_verified = False
            user.preferred_language = 'en'
            user.deleted_at = timezone.now()
            user.set_unusable_password()
            user.save()

            farmer_profile = FarmerProfile.objects.filter(user=user).first()
            if farmer_profile is not None:
                farmer_profile.farm_name = f'Closed Farm #{user_id}'
                farmer_profile.location = 'Unavailable'
                farmer_profile.latitude = None
                farmer_profile.longitude = None
                farmer_profile.description = ''
                farmer_profile.organic_certified = False
                farmer_profile.save(
                    update_fields=[
                        'farm_name',
                        'location',
                        'latitude',
                        'longitude',
                        'description',
                        'organic_certified',
                    ]
                )
                Product.objects.filter(farmer=user, is_available=True).update(is_available=False)
                Post.objects.filter(farmer=user, status='active').update(status='archived')

            buyer_profile = BuyerProfile.objects.filter(user=user).first()
            if buyer_profile is not None:
                buyer_profile.company_name = ''
                buyer_profile.delivery_address = ''
                buyer_profile.preferences = ''
                buyer_profile.save(update_fields=['company_name', 'delivery_address', 'preferences'])

            # Remove personal cart, waitlist, follows, saved favorites, auth tokens, and password history
            from accounts.models import SavedFarmer
            from notifications.models import UserNotificationPreference
            from products.models import SavedProduct

            Cart.objects.filter(buyer=user).delete()
            Waitlist.objects.filter(buyer=user).delete()
            CropFollower.objects.filter(buyer=user).delete()
            SavedProduct.objects.filter(buyer=user).delete()
            SavedFarmer.objects.filter(buyer=user).delete()
            UserNotificationPreference.objects.filter(user=user).delete()
            if farmer_profile is not None:
                SavedFarmer.objects.filter(farmer_profile=farmer_profile).delete()
                SavedProduct.objects.filter(product__farmer=user).delete()
            SecurityToken.objects.filter(user=user).delete()
            PasswordHistory.objects.filter(user=user).delete()

            invalidate_user_sessions(user, disconnect_chat=True)

            audit_log = AdminAuditService.record(
                actor=None,
                action='user.self_deleted',
                target_type='user',
                target_id=user_id,
                target_label=f'deleted_user:{user_id}',
                reason=cleaned_reason,
                metadata={
                    'user_type': user_role,
                    'self_service': True,
                    'had_farmer_profile': farmer_profile is not None,
                    'had_buyer_profile': buyer_profile is not None,
                },
                request=request,
            )

            if old_avatar_storage and old_avatar_name:
                def _cleanup_avatar():
                    try:
                        old_avatar_storage.delete(old_avatar_name)
                    except Exception:
                        pass

                transaction.on_commit(_cleanup_avatar)

        return {
            'detail': 'Your account has been permanently deleted and personal data anonymized.',
            'user_id': user_id,
            'audit_log_id': audit_log.id,
        }
