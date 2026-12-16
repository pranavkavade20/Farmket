from decimal import Decimal, InvalidOperation
from django.db import transaction
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.permissions import is_admin_user
from .models import CropGrowth, CropReservation, CropFollower
from zoneinfo import ZoneInfo
from .serializers import (
    CropGrowthSerializer,
    CropReservationSerializer,
    CropWeatherAdvisorySerializer,
)
from .tasks import schedule_waitlist_notification
from .weather_service import get_weather_advisory_for_crop
from products.models import Product
from products.permissions import IsFarmerOwnerOrReadOnly

class CropGrowthViewSet(viewsets.ModelViewSet):
    queryset = CropGrowth.objects.all()
    serializer_class = CropGrowthSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsFarmerOwnerOrReadOnly]

    def get_queryset(self):
        qs = CropGrowth.objects.select_related('farmer', 'product').prefetch_related('stage_history', 'reservations')
        user = self.request.user
        
        if not user or not user.is_authenticated:
            return qs.exclude(stage='HARVESTED')
            
        if is_admin_user(user):
            return qs
            
        if hasattr(user, 'is_farmer') and user.is_farmer:
            # Farmer sees their own crops
            return qs.filter(farmer=user)
            
        # Buyers see available upcoming harvests
        return qs.exclude(stage='HARVESTED')

    def perform_create(self, serializer):
        # Automatically set available_quantity equal to expected_quantity on creation
        expected = serializer.validated_data.get('expected_quantity')
        serializer.save(farmer=self.request.user, available_quantity=expected)

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def upcoming(self, request):
        qs = CropGrowth.objects.exclude(stage='HARVESTED').order_by('expected_harvest_date')[:20]
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(
        detail=False,
        methods=['get'],
        url_path='planning-summary',
        permission_classes=[permissions.IsAuthenticated],
    )
    def planning_summary(self, request):
        user = request.user
        if user.user_type != 'farmer':
            return Response(
                {'error': 'Crop planning summary is only available to farmers.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        crops = list(
            CropGrowth.objects.filter(farmer=user)
            .select_related('product', 'product__category')
            .order_by('expected_harvest_date', '-created_at')
        )
        today_ist = timezone.localdate(timezone=ZoneInfo('Asia/Kolkata')) if hasattr(CropGrowth, 'is_within_prebook_cutoff') else timezone.localdate()

        active_batches = 0
        harvested_batches = 0
        overdue_batches = 0
        upcoming_7d_batches = 0
        cutoff_locked_batches = 0
        total_expected = Decimal('0')
        total_reserved = Decimal('0')
        slip_days: list[int] = []
        timeline: list[dict] = []

        for crop in crops:
            prod = crop.product
            reserved_qty = max(Decimal('0'), (crop.expected_quantity or Decimal('0')) - (crop.available_quantity or Decimal('0')))
            total_expected += crop.expected_quantity or Decimal('0')
            total_reserved += reserved_qty

            is_cutoff = crop.is_within_prebook_cutoff(today_ist)
            delay_days = None
            if crop.stage == 'HARVESTED':
                harvested_batches += 1
                if crop.actual_harvest_date and crop.expected_harvest_date:
                    delay_days = (crop.actual_harvest_date - crop.expected_harvest_date).days
                    slip_days.append(delay_days)
            else:
                active_batches += 1
                if crop.expected_harvest_date:
                    delta = (crop.expected_harvest_date - today_ist).days
                    if delta < 0:
                        overdue_batches += 1
                    elif delta <= 7:
                        upcoming_7d_batches += 1
                if is_cutoff:
                    cutoff_locked_batches += 1

            timeline.append({
                'id': crop.id,
                'product_id': prod.id if prod else None,
                'product_name': prod.name if prod else 'Crop Listing',
                'category_name': prod.category.name if prod and prod.category else None,
                'unit': prod.unit if prod else 'kg',
                'stage': crop.stage,
                'progress': crop.progress_percentage,
                'sowing_date': crop.sowing_date.isoformat() if crop.sowing_date else None,
                'expected_harvest_date': crop.expected_harvest_date.isoformat() if crop.expected_harvest_date else None,
                'actual_harvest_date': crop.actual_harvest_date.isoformat() if crop.actual_harvest_date else None,
                'prebook_cutoff_days': int(crop.prebook_cutoff_days or 0),
                'prebook_closes_on': crop.prebook_closes_on.isoformat() if crop.prebook_closes_on else None,
                'is_prebook_cutoff_reached': is_cutoff,
                'schedule_status': crop.schedule_status,
                'days_until_harvest': crop.days_until_harvest,
                'harvest_delay_days': delay_days,
                'expected_quantity': float(crop.expected_quantity or 0),
                'available_quantity': float(crop.available_quantity or 0),
                'reserved_quantity': float(reserved_qty),
            })

        avg_slip = round(sum(slip_days) / len(slip_days), 1) if slip_days else None
        return Response({
            'as_of_ist_date': today_ist.isoformat(),
            'summary': {
                'total_batches': len(crops),
                'active_batches': active_batches,
                'harvested_batches': harvested_batches,
                'overdue_batches': overdue_batches,
                'upcoming_7d_batches': upcoming_7d_batches,
                'cutoff_locked_batches': cutoff_locked_batches,
                'total_expected_yield': float(total_expected),
                'total_reserved_yield': float(total_reserved),
                'avg_harvest_variance_days': avg_slip,
            },
            'timeline': timeline,
        })

    @action(
        detail=True,
        methods=['get'],
        url_path='weather-advisory',
        permission_classes=[permissions.IsAuthenticated],
    )
    def weather_advisory(self, request, pk=None):
        """
        Farmer-only endpoint returning normalized OpenWeather current conditions,
        5-day forecast, and Farmket general weather advisories for the owner's farm.
        """
        user = request.user
        if is_admin_user(user) or getattr(user, 'user_type', None) != 'farmer':
            return Response(
                {'error': 'Weather advisory is only available to farmers.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        crop = (
            CropGrowth.objects.select_related('farmer', 'farmer__farmer_profile', 'product')
            .filter(pk=pk)
            .first()
        )
        if not crop:
            return Response(
                {'error': 'Crop batch not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if crop.farmer_id != user.id:
            return Response(
                {'error': 'You do not have permission to view weather advisory for this crop.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        force_refresh = str(request.query_params.get('refresh', '')).lower() in ('1', 'true', 'yes')
        payload, http_status = get_weather_advisory_for_crop(crop, force_refresh=force_refresh)
        return Response(CropWeatherAdvisorySerializer(payload).data, status=http_status)

    @transaction.atomic
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated, IsFarmerOwnerOrReadOnly])
    def update_stage(self, request, pk=None):
        crop_obj = self.get_object()
        crop = CropGrowth.objects.select_for_update().get(pk=crop_obj.pk)
        new_stage = request.data.get('stage')
        remarks = request.data.get('remarks', '')

        if not new_stage or new_stage not in ['PLANTED', 'GROWING', 'NEAR_HARVEST', 'HARVESTED']:
            return Response({'error': 'Invalid stage'}, status=status.HTTP_400_BAD_REQUEST)

        # The history creation and notification will be handled by signals
        crop.stage = new_stage

        if new_stage == 'HARVESTED' and not crop.actual_harvest_date:
            crop.actual_harvest_date = timezone.now().date()

            if crop.product_id:
                from products.models import InventoryAdjustment

                product = Product.objects.select_for_update().get(pk=crop.product_id)
                credited = int(crop.available_quantity)
                prev_stock = int(product.stock_quantity or 0)
                product.stock_quantity = prev_stock + credited
                product.save(update_fields=['stock_quantity', 'updated_at'])
                if credited != 0:
                    InventoryAdjustment.objects.create(
                        product=product,
                        actor=request.user,
                        delta=credited,
                        previous_stock=prev_stock,
                        new_stock=product.stock_quantity,
                        reason='harvest_credited',
                        lot_code=product.harvest_lot_code or '',
                    )
                if product.stock_quantity > 0:
                    schedule_waitlist_notification(crop.pk)

            from orders.models import OrderItem
            reservations = crop.reservations.select_for_update().filter(reservation_status__in=['PENDING', 'CONFIRMED'])
            for res in reservations:
                if res.order_id:
                    order_items = OrderItem.objects.select_for_update().filter(
                        order_id=res.order_id,
                        crop_growth=crop,
                        is_prebooking=True,
                    ).exclude(status='cancelled')
                else:
                    order_items = OrderItem.objects.select_for_update().filter(
                        order__buyer=res.buyer,
                        crop_growth=crop,
                        is_prebooking=True,
                    ).exclude(status='cancelled')
                for item in order_items:
                    item.is_prebooking = False
                    item.save(update_fields=['is_prebooking'])
                res.reservation_status = 'COMPLETED'
                res.save(update_fields=['reservation_status'])

            # Also clear prebooking flag on any remaining active order items for this crop
            OrderItem.objects.select_for_update().filter(
                crop_growth=crop,
                is_prebooking=True,
            ).exclude(status='cancelled').update(is_prebooking=False)

        # Attach remarks so the signal can use it
        crop._stage_remarks = remarks
        crop._updated_by = request.user
        crop.save()

        return Response({'status': 'Stage updated', 'current_stage': crop.stage})

    @transaction.atomic
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def reserve(self, request, pk=None):
        crop_obj = self.get_object()
        crop = CropGrowth.objects.select_for_update().get(pk=crop_obj.pk)

        if hasattr(request.user, 'is_farmer') and request.user.is_farmer and request.user == crop.farmer:
            return Response({'error': 'Farmers cannot reserve their own crops'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            quantity_requested = Decimal(str(request.data.get('quantity', 0)))
        except (InvalidOperation, TypeError, ValueError):
            return Response({'error': 'Invalid quantity'}, status=status.HTTP_400_BAD_REQUEST)

        if quantity_requested <= 0:
            return Response({'error': 'Quantity must be greater than 0'}, status=status.HTTP_400_BAD_REQUEST)

        if crop.is_within_prebook_cutoff():
            return Response(
                {
                    'error': (
                        f"Pre-booking closed {crop.prebook_cutoff_days} day(s) before expected harvest "
                        f"({crop.prebook_closes_on})."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if quantity_requested > crop.available_quantity:
            return Response({'error': 'Requested quantity exceeds available quantity'}, status=status.HTTP_400_BAD_REQUEST)

        # Create reservation
        reservation = CropReservation.objects.create(
            buyer=request.user,
            crop_growth=crop,
            quantity_reserved=quantity_requested,
            expected_delivery_date=request.data.get('expected_delivery_date', crop.expected_harvest_date)
        )

        # Deduct from available quantity
        crop.available_quantity -= quantity_requested
        crop.save(update_fields=['available_quantity', 'last_updated'])

        serializer = CropReservationSerializer(reservation)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def follow(self, request, pk=None):
        crop = self.get_object()
        follower, created = CropFollower.objects.get_or_create(buyer=request.user, crop_growth=crop)
        if not created:
            return Response({'message': 'Already following'}, status=status.HTTP_200_OK)
        return Response({'status': 'followed'}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def unfollow(self, request, pk=None):
        crop = self.get_object()
        CropFollower.objects.filter(buyer=request.user, crop_growth=crop).delete()
        return Response({'status': 'unfollowed'}, status=status.HTTP_200_OK)

class CropReservationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CropReservationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if is_admin_user(user):
            return CropReservation.objects.all()
        if hasattr(user, 'is_farmer') and user.is_farmer:
            return CropReservation.objects.filter(crop_growth__farmer=user)
        return CropReservation.objects.filter(buyer=user)
        
    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        reservation = self.get_object()
        if request.user != reservation.crop_growth.farmer:
            return Response({'error': 'Only the farmer can approve'}, status=status.HTTP_403_FORBIDDEN)
            
        reservation.reservation_status = 'CONFIRMED'
        reservation.save()
        return Response({'status': 'approved'})
        
    @staticmethod
    def _cancel_reservation_and_sync_order(reservation, actor) -> list[int]:
        """
        Mark a reservation CANCELLED, restore CropGrowth capacity, cancel any linked
        unshipped OrderItem while recalculating the parent Order status, and stage
        pending refunds if the linked Order was already paid.
        """
        crop = CropGrowth.objects.select_for_update().get(pk=reservation.crop_growth_id)
        if reservation.order_id:
            reservation._skip_reservation_notification = True
        reservation.reservation_status = 'CANCELLED'
        reservation.save(update_fields=['reservation_status'])

        crop.available_quantity += reservation.quantity_reserved
        crop.save(update_fields=['available_quantity', 'last_updated'])
        if reservation.quantity_reserved > 0:
            schedule_waitlist_notification(crop.pk)

        refund_ids: list[int] = []
        if reservation.order_id:
            from orders.models import Order, OrderItem, OrderStatusHistory, PaymentTransaction
            from services.payment_service import PaymentService

            order = Order.objects.select_for_update().get(pk=reservation.order_id)
            linked_items = list(
                OrderItem.objects.select_for_update().filter(
                    order=order,
                    crop_growth_id=reservation.crop_growth_id,
                    is_prebooking=True,
                ).exclude(status__in=['shipped', 'delivered', 'cancelled'])
            )

            for item in linked_items:
                OrderStatusHistory.objects.create(
                    order_item=item,
                    previous_status=item.status,
                    new_status='cancelled',
                    updated_by=actor,
                )
                item.status = 'cancelled'
                item.save(update_fields=['status'])

            order.update_status_based_on_items()

            if linked_items:
                from services.notification_service import NotificationService
                from services.order_service import OrderService

                recipient = reservation.buyer if actor.id == crop.farmer_id else crop.farmer
                should_notify_recipient = recipient.id != actor.id and (
                    recipient.id != crop.farmer_id
                    or OrderService._farmers_notified_for_order(order)
                )
                if should_notify_recipient:
                    actor_role = 'Farmer' if actor.id == crop.farmer_id else 'Buyer'
                    crop_name = crop.product.name if crop.product else 'crop pre-booking'
                    NotificationService.notify_user(
                        user=recipient,
                        notification_type='order_update',
                        title=f"Pre-Booking Cancelled: {crop_name}",
                        message=(
                            f"{actor_role} cancelled the pre-booking reservation for "
                            f"{crop_name} in order {order.order_number}."
                        ),
                        content_object=order,
                        data={
                            'kind': 'reservation_cancelled',
                            'order_id': order.id,
                            'reservation_id': reservation.id,
                            'crop_growth_id': crop.pk,
                        },
                        dedupe_key=f'res_{reservation.id}_cancelled_u{recipient.id}',
                    )

            if linked_items and order.payment_status in ('paid', 'partially_refunded'):
                refund_ids = PaymentService.prepare_pending_refunds_for_items(
                    order,
                    linked_items,
                    actor,
                    reason=f'Pre-booking reservation #{reservation.id} cancelled',
                )
            elif order.status == 'cancelled' and order.payment_status in (
                'unpaid', 'pending_payment', 'failed', 'cod_pending', 'legacy_unverified'
            ):
                order.payment_status = 'cancelled'
                order.save(update_fields=['payment_status', 'updated_at'])
                PaymentTransaction.objects.filter(order=order, status='created').update(status='cancelled')
            else:
                from services.order_service import OrderService
                OrderService._sync_cod_settlement_status(order, actor)

        return refund_ids

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        res_obj = self.get_object()
        refund_ids: list[int] = []
        with transaction.atomic():
            if res_obj.order_id:
                from orders.models import Order
                Order.objects.select_for_update().get(pk=res_obj.order_id)

            reservation = CropReservation.objects.select_for_update().select_related('crop_growth').get(pk=res_obj.pk)
            if request.user != reservation.crop_growth.farmer:
                return Response({'error': 'Only the farmer can reject'}, status=status.HTTP_403_FORBIDDEN)

            if reservation.reservation_status in ['CANCELLED', 'COMPLETED']:
                return Response(
                    {'error': f'Reservation is already {reservation.reservation_status.lower()}.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            refund_ids = self._cancel_reservation_and_sync_order(reservation, request.user)

        if refund_ids:
            from services.payment_service import PaymentService
            PaymentService.execute_pending_refunds(refund_ids)

        return Response({'status': 'rejected'})

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        res_obj = self.get_object()
        refund_ids: list[int] = []
        with transaction.atomic():
            if res_obj.order_id:
                from orders.models import Order
                Order.objects.select_for_update().get(pk=res_obj.order_id)

            reservation = CropReservation.objects.select_for_update().select_related('crop_growth').get(pk=res_obj.pk)
            # Either the buyer who made the reservation or the farmer can cancel
            if request.user != reservation.buyer and request.user != reservation.crop_growth.farmer:
                return Response({'error': 'You do not have permission to cancel this reservation.'}, status=status.HTTP_403_FORBIDDEN)

            if reservation.reservation_status in ['CANCELLED', 'COMPLETED']:
                return Response({'error': f'Reservation is already {reservation.reservation_status.lower()}.'}, status=status.HTTP_400_BAD_REQUEST)

            refund_ids = self._cancel_reservation_and_sync_order(reservation, request.user)

        if refund_ids:
            from services.payment_service import PaymentService
            PaymentService.execute_pending_refunds(refund_ids)

        return Response({'status': 'cancelled', 'message': 'Reservation cancelled successfully.'})
