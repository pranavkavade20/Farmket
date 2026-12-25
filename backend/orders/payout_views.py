import csv
import io
from datetime import datetime, time
from django.core.exceptions import PermissionDenied
from django.db.models import Count
from django.http import HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminUser, is_admin_user
from .models import FarmerPayoutBatch, FarmerSettlementEntry
from .serializers import FarmerPayoutBatchSerializer, FarmerSettlementEntrySerializer
from services.payout_service import PayoutService


class IsFarmerOrAdmin(permissions.BasePermission):
    """Allow access only to authenticated Farmers and Admins; Buyers are strictly blocked."""

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return is_admin_user(user) or getattr(user, 'user_type', None) == 'farmer'


class PayoutPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


def _sanitize_csv_cell(value) -> str:
    """Neutralize spreadsheet formula-injection characters (=, +, -, @, tab, CR)."""
    text = '' if value is None else str(value)
    if text and text[0] in ('=', '+', '-', '@', '\t', '\r'):
        return f"'{text}"
    return text


def _apply_date_range(qs, field_name: str, date_from: str | None, date_to: str | None):
    if date_from:
        parsed_from = parse_date(date_from)
        if parsed_from:
            dt_from = timezone.make_aware(datetime.combine(parsed_from, time.min))
            qs = qs.filter(**{f'{field_name}__gte': dt_from})
    if date_to:
        parsed_to = parse_date(date_to)
        if parsed_to:
            dt_to = timezone.make_aware(datetime.combine(parsed_to, time.max))
            qs = qs.filter(**{f'{field_name}__lte': dt_to})
    return qs


class FarmerPayoutSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsFarmerOrAdmin]

    def get(self, request):
        user = request.user
        if is_admin_user(user):
            raw_farmer = request.query_params.get('farmer')
            if raw_farmer:
                try:
                    farmer_id = int(raw_farmer)
                except (TypeError, ValueError):
                    return Response({'error': 'Invalid farmer id.'}, status=status.HTTP_400_BAD_REQUEST)
                return Response(PayoutService.get_farmer_summary(farmer_id))
            # Aggregate summary for admin without specific farmer filter
            recon = PayoutService.get_reconciliation_summary()
            return Response({
                'farmer_id': None,
                'commission_rate_default': recon['commission_rate_default'],
                'eligible_online_balance': recon['ledger_online_eligible'],
                'raw_eligible_balance': recon['ledger_online_eligible'],
                'adjustment_carryforward': '0.00',
                'batched_amount': recon['ledger_online_batched'],
                'paid_out_total': recon['ledger_online_paid'],
                'cod_collected_total': recon['ledger_cod_direct_total'],
                'gross_sales_total': recon['ledger_online_gross'],
                'commission_total': recon['ledger_online_commission'],
                'refund_debit_total': recon['ledger_online_refunds'],
                'eligible_entry_count': FarmerSettlementEntry.objects.filter(
                    settlement_mode='platform_payout', status='eligible'
                ).count(),
                'active_batch_count': FarmerPayoutBatch.objects.filter(
                    status__in=('draft', 'approved')
                ).count(),
                'paid_batch_count': FarmerPayoutBatch.objects.filter(status='paid').count(),
            })

        return Response(PayoutService.get_farmer_summary(user.id))


class FarmerSettlementLedgerListView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsFarmerOrAdmin]

    def get(self, request):
        user = request.user
        qs = FarmerSettlementEntry.objects.select_related(
            'farmer', 'order', 'order_item', 'order_item__product', 'payout_batch'
        )
        if is_admin_user(user):
            raw_farmer = request.query_params.get('farmer')
            if raw_farmer:
                try:
                    qs = qs.filter(farmer_id=int(raw_farmer))
                except (TypeError, ValueError):
                    return Response({'error': 'Invalid farmer id.'}, status=status.HTTP_400_BAD_REQUEST)
        else:
            qs = qs.filter(farmer=user)

        for param in ('status', 'entry_type', 'payment_channel', 'settlement_mode'):
            value = request.query_params.get(param)
            if value:
                qs = qs.filter(**{param: value})

        batch_param = request.query_params.get('batch')
        if batch_param:
            try:
                qs = qs.filter(payout_batch_id=int(batch_param))
            except (TypeError, ValueError):
                return Response({'error': 'Invalid batch id.'}, status=status.HTTP_400_BAD_REQUEST)

        qs = _apply_date_range(
            qs,
            'created_at',
            request.query_params.get('date_from'),
            request.query_params.get('date_to'),
        )

        paginator = PayoutPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        serializer = FarmerSettlementEntrySerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class FarmerPayoutBatchListView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsFarmerOrAdmin]

    def get(self, request):
        user = request.user
        qs = FarmerPayoutBatch.objects.select_related(
            'farmer', 'created_by', 'approved_by', 'paid_by'
        ).annotate(entries_count=Count('entries'))

        if is_admin_user(user):
            raw_farmer = request.query_params.get('farmer')
            if raw_farmer:
                try:
                    qs = qs.filter(farmer_id=int(raw_farmer))
                except (TypeError, ValueError):
                    return Response({'error': 'Invalid farmer id.'}, status=status.HTTP_400_BAD_REQUEST)
        else:
            qs = qs.filter(farmer=user)

        batch_status = request.query_params.get('status')
        if batch_status:
            qs = qs.filter(status=batch_status)

        paginator = PayoutPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        serializer = FarmerPayoutBatchSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class FarmerPayoutBatchDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsFarmerOrAdmin]

    def get(self, request, pk: int):
        batch = (
            FarmerPayoutBatch.objects.select_related(
                'farmer', 'created_by', 'approved_by', 'paid_by'
            )
            .annotate(entries_count=Count('entries'))
            .filter(pk=pk)
            .first()
        )
        if not batch:
            return Response({'error': 'Payout batch not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not is_admin_user(request.user) and batch.farmer_id != request.user.id:
            return Response(
                {'error': 'You do not have permission to view this payout batch.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        data = FarmerPayoutBatchSerializer(batch).data
        entries = batch.entries.select_related(
            'farmer', 'order', 'order_item', 'order_item__product', 'payout_batch'
        ).order_by('-created_at', '-id')
        data['entries'] = FarmerSettlementEntrySerializer(entries, many=True).data
        return Response(data)


class AdminEligibleFarmersView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def get(self, request):
        return Response({'results': PayoutService.get_eligible_farmers_summary()})


class AdminCreatePayoutBatchView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def post(self, request):
        raw_farmer = request.data.get('farmer_id')
        try:
            farmer_id = int(raw_farmer)
        except (TypeError, ValueError):
            return Response({'error': 'A valid farmer_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        entry_ids = request.data.get('entry_ids')
        payout_method = str(request.data.get('payout_method') or 'manual_bank').strip()
        notes = str(request.data.get('notes') or '').strip()

        try:
            batch = PayoutService.create_batch(
                admin_user=request.user,
                farmer_id=farmer_id,
                entry_ids=entry_ids,
                payout_method=payout_method,
                notes=notes,
                request=request,
            )
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        batch = FarmerPayoutBatch.objects.select_related(
            'farmer', 'created_by', 'approved_by', 'paid_by'
        ).annotate(entries_count=Count('entries')).get(pk=batch.pk)
        return Response(FarmerPayoutBatchSerializer(batch).data, status=status.HTTP_201_CREATED)


class AdminApprovePayoutBatchView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def post(self, request, pk: int):
        try:
            batch = PayoutService.approve_batch(batch_id=pk, admin_user=request.user, request=request)
        except FarmerPayoutBatch.DoesNotExist:
            return Response({'error': 'Payout batch not found.'}, status=status.HTTP_404_NOT_FOUND)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(FarmerPayoutBatchSerializer(batch).data)


class AdminMarkPayoutBatchPaidView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def post(self, request, pk: int):
        external_reference = str(request.data.get('external_reference') or '').strip()
        notes = str(request.data.get('notes') or '').strip()
        try:
            batch = PayoutService.mark_batch_paid(
                batch_id=pk,
                admin_user=request.user,
                external_reference=external_reference,
                notes=notes,
                request=request,
            )
        except FarmerPayoutBatch.DoesNotExist:
            return Response({'error': 'Payout batch not found.'}, status=status.HTTP_404_NOT_FOUND)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(FarmerPayoutBatchSerializer(batch).data)


class AdminFailPayoutBatchView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def post(self, request, pk: int):
        failure_reason = str(request.data.get('failure_reason') or '').strip()
        try:
            batch = PayoutService.release_batch(
                batch_id=pk,
                admin_user=request.user,
                target_status='failed',
                reason=failure_reason,
                request=request,
            )
        except FarmerPayoutBatch.DoesNotExist:
            return Response({'error': 'Payout batch not found.'}, status=status.HTTP_404_NOT_FOUND)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(FarmerPayoutBatchSerializer(batch).data)


class AdminCancelPayoutBatchView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def post(self, request, pk: int):
        reason = str(request.data.get('reason') or '').strip()
        try:
            batch = PayoutService.release_batch(
                batch_id=pk,
                admin_user=request.user,
                target_status='cancelled',
                reason=reason,
                request=request,
            )
        except FarmerPayoutBatch.DoesNotExist:
            return Response({'error': 'Payout batch not found.'}, status=status.HTTP_404_NOT_FOUND)
        except PermissionDenied as exc:
            return Response({'error': str(exc)}, status=status.HTTP_403_FORBIDDEN)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) else exc.detail
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(FarmerPayoutBatchSerializer(batch).data)


class AdminPayoutReconciliationView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def get(self, request):
        return Response(PayoutService.get_reconciliation_summary())


class AdminPayoutExportCsvView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsAdminUser]

    def get(self, request):
        qs = FarmerSettlementEntry.objects.select_related(
            'farmer', 'order', 'order_item', 'order_item__product', 'payout_batch'
        )
        for param in ('status', 'entry_type', 'payment_channel', 'settlement_mode'):
            value = request.query_params.get(param)
            if value:
                qs = qs.filter(**{param: value})

        qs = _apply_date_range(
            qs,
            'created_at',
            request.query_params.get('date_from'),
            request.query_params.get('date_to'),
        )

        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow([
            'Entry ID',
            'Created At',
            'Farmer Username',
            'Farmer Name',
            'Order Number',
            'Order Item ID',
            'Product Name',
            'Entry Type',
            'Payment Channel',
            'Settlement Mode',
            'Gross Amount (INR)',
            'Commission Rate (%)',
            'Commission Amount (INR)',
            'Net Amount (INR)',
            'Status',
            'Batch Number',
            'External Reference',
        ])

        for entry in qs.iterator(chunk_size=500):
            farmer_name = f"{entry.farmer.first_name} {entry.farmer.last_name}".strip() or entry.farmer.username
            product_name = (
                (entry.metadata or {}).get('product_name')
                or (entry.order_item.product.name if entry.order_item_id and entry.order_item.product_id else '')
            )
            writer.writerow([
                _sanitize_csv_cell(entry.id),
                _sanitize_csv_cell(entry.created_at.isoformat()),
                _sanitize_csv_cell(entry.farmer.username),
                _sanitize_csv_cell(farmer_name),
                _sanitize_csv_cell(entry.order.order_number),
                _sanitize_csv_cell(entry.order_item_id),
                _sanitize_csv_cell(product_name),
                _sanitize_csv_cell(entry.entry_type),
                _sanitize_csv_cell(entry.payment_channel),
                _sanitize_csv_cell(entry.settlement_mode),
                _sanitize_csv_cell(entry.gross_amount),
                _sanitize_csv_cell(entry.commission_rate),
                _sanitize_csv_cell(entry.commission_amount),
                _sanitize_csv_cell(entry.net_amount),
                _sanitize_csv_cell(entry.status),
                _sanitize_csv_cell(entry.payout_batch.batch_number if entry.payout_batch_id else ''),
                _sanitize_csv_cell(entry.payout_batch.external_reference if entry.payout_batch_id else ''),
            ])

        response = HttpResponse(buffer.getvalue(), content_type='text/csv; charset=utf-8')
        stamp = timezone.now().strftime('%Y%m%d')
        response['Content-Disposition'] = f'attachment; filename="farmket-payout-ledger-{stamp}.csv"'
        response['Cache-Control'] = 'private, no-store'
        return response
