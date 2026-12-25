from datetime import timedelta
from django.db import IntegrityError
from django.db.models import F as models_F, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_time
from rest_framework import permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminUser
from .models import DeliverySlot
from .serializers import DeliverySlotSerializer
from services.delivery_slot_service import DeliverySlotService, IST_TZ, is_slot_expired


class DeliverySlotListView(APIView):
    """
    Read-only upcoming delivery slot availability endpoint (IST Asia/Kolkata).
    Never performs DB writes on GET.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        today_ist = timezone.now().astimezone(IST_TZ).date()
        date_from = parse_date(request.query_params.get('date_from') or '') or today_ist
        date_to = parse_date(request.query_params.get('date_to') or '') or (today_ist + timedelta(days=14))
        include_full = str(request.query_params.get('include_full', 'true')).lower() in ('true', '1', 'yes')

        qs = DeliverySlot.objects.filter(
            is_active=True,
            slot_date__gte=date_from,
            slot_date__lte=date_to,
        ).order_by('slot_date', 'start_time', 'id')

        now = timezone.now()
        results = []
        for slot in qs:
            if is_slot_expired(slot, now_utc=now):
                continue
            if not include_full and slot.reserved_count >= slot.capacity:
                continue
            results.append(slot)

        serializer = DeliverySlotSerializer(results, many=True)
        return Response({'timezone': 'Asia/Kolkata', 'results': serializer.data})


class AdminDeliverySlotListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def get(self, request):
        qs = DeliverySlot.objects.all().order_by('-slot_date', 'start_time', 'id')
        date_from = parse_date(request.query_params.get('date_from') or '')
        date_to = parse_date(request.query_params.get('date_to') or '')
        if date_from:
            qs = qs.filter(slot_date__gte=date_from)
        if date_to:
            qs = qs.filter(slot_date__lte=date_to)
        raw_active = request.query_params.get('is_active')
        if raw_active in ('true', 'false', '1', '0'):
            qs = qs.filter(is_active=raw_active in ('true', '1'))

        active_count = qs.filter(is_active=True).count()
        full_count = qs.filter(is_active=True, reserved_count__gte=models_F('capacity')).count()
        agg = qs.filter(is_active=True).aggregate(
            total_capacity=Coalesce(Sum('capacity'), 0),
            total_reserved=Coalesce(Sum('reserved_count'), 0),
        )
        try:
            page = max(1, int(request.query_params.get('page', '1')))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(200, max(1, int(request.query_params.get('page_size', '200'))))
        except (TypeError, ValueError):
            page_size = 200
        total_count = qs.count()
        offset = (page - 1) * page_size
        slots = list(qs[offset:offset + page_size])
        return Response({
            'timezone': 'Asia/Kolkata',
            'count': total_count,
            'page': page,
            'page_size': page_size,
            'summary': {
                'active_slots': active_count,
                'full_slots': full_count,
                'total_capacity': int(agg['total_capacity']),
                'total_reserved': int(agg['total_reserved']),
            },
            'results': DeliverySlotSerializer(slots, many=True).data,
        })

    def post(self, request):
        slot_date = parse_date(str(request.data.get('slot_date') or ''))
        start_time = parse_time(str(request.data.get('start_time') or ''))
        end_time = parse_time(str(request.data.get('end_time') or ''))
        if not slot_date or not start_time or not end_time:
            return Response(
                {'error': 'Valid slot_date, start_time, and end_time are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if end_time <= start_time:
            return Response(
                {'error': 'end_time must be after start_time.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        window_code = str(request.data.get('window_code') or 'custom').strip()
        valid_codes = {c[0] for c in DeliverySlot.WINDOW_CHOICES}
        if window_code not in valid_codes:
            return Response({'error': 'Invalid window_code.'}, status=status.HTTP_400_BAD_REQUEST)

        label = str(request.data.get('label') or '').strip()[:60]
        try:
            capacity = int(request.data.get('capacity', 20))
            cutoff_hours = int(request.data.get('cutoff_hours', 2))
        except (TypeError, ValueError):
            return Response({'error': 'capacity and cutoff_hours must be integers.'}, status=status.HTTP_400_BAD_REQUEST)
        if capacity < 1 or cutoff_hours < 0 or cutoff_hours > 72:
            return Response({'error': 'capacity must be >= 1 and cutoff_hours between 0 and 72.'}, status=status.HTTP_400_BAD_REQUEST)

        is_active = bool(request.data.get('is_active', True))
        try:
            slot = DeliverySlot.objects.create(
                slot_date=slot_date,
                window_code=window_code,
                label=label,
                start_time=start_time,
                end_time=end_time,
                capacity=capacity,
                cutoff_hours=cutoff_hours,
                is_active=is_active,
            )
        except IntegrityError:
            return Response(
                {'error': 'A delivery slot with this date and time window already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(DeliverySlotSerializer(slot).data, status=status.HTTP_201_CREATED)


class AdminDeliverySlotDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def patch(self, request, pk: int):
        slot = DeliverySlot.objects.filter(pk=pk).first()
        if not slot:
            return Response({'error': 'Delivery slot not found.'}, status=status.HTTP_404_NOT_FOUND)

        update_fields = ['updated_at']
        if 'capacity' in request.data:
            try:
                new_cap = int(request.data['capacity'])
            except (TypeError, ValueError):
                return Response({'error': 'capacity must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)
            if new_cap < slot.reserved_count:
                return Response(
                    {'error': f'capacity cannot be reduced below current reserved_count ({slot.reserved_count}).'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if new_cap < 1:
                return Response({'error': 'capacity must be at least 1.'}, status=status.HTTP_400_BAD_REQUEST)
            slot.capacity = new_cap
            update_fields.append('capacity')

        if 'cutoff_hours' in request.data:
            try:
                new_cutoff = int(request.data['cutoff_hours'])
            except (TypeError, ValueError):
                return Response({'error': 'cutoff_hours must be an integer.'}, status=status.HTTP_400_BAD_REQUEST)
            if new_cutoff < 0 or new_cutoff > 72:
                return Response({'error': 'cutoff_hours must be between 0 and 72.'}, status=status.HTTP_400_BAD_REQUEST)
            slot.cutoff_hours = new_cutoff
            update_fields.append('cutoff_hours')

        if 'is_active' in request.data:
            slot.is_active = bool(request.data['is_active'])
            update_fields.append('is_active')

        if 'label' in request.data:
            slot.label = str(request.data['label'] or '').strip()[:60]
            update_fields.append('label')

        slot.save(update_fields=update_fields)
        return Response(DeliverySlotSerializer(slot).data)


class AdminGenerateDeliverySlotsView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def post(self, request):
        try:
            days = int(request.data.get('days', 7))
            capacity = int(request.data.get('capacity', 20))
            cutoff_hours = int(request.data.get('cutoff_hours', 2))
        except (TypeError, ValueError):
            return Response(
                {'error': 'days, capacity, and cutoff_hours must be integers.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_start = request.data.get('start_date')
        start_date = parse_date(str(raw_start)) if raw_start else None

        try:
            result = DeliverySlotService.generate_default_slots(
                days=days,
                capacity=capacity,
                cutoff_hours=cutoff_hours,
                start_date=start_date,
            )
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(result, status=status.HTTP_200_OK)
