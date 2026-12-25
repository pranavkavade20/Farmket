from decimal import Decimal, ROUND_HALF_UP
from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.db import IntegrityError, transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from accounts.permissions import is_admin_user
from accounts.services.audit_service import AdminAuditService
from orders.models import (
    FarmerPayoutBatch,
    FarmerSettlementEntry,
    Order,
    OrderItem,
    PaymentTransaction,
    Refund,
)
from services.notification_service import NotificationService

ZERO = Decimal('0.00')
HUNDRED = Decimal('100.00')
VERIFIED_ONLINE_STATUSES = ('paid', 'partially_refunded')


def quantize_money(value) -> Decimal:
    return Decimal(str(value or '0.00')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def get_platform_commission_rate() -> Decimal:
    rate = getattr(settings, 'PLATFORM_COMMISSION_RATE', ZERO)
    return quantize_money(rate)


class PayoutService:
    """
    Append-only farmer settlement ledger and payout batch engine (P8-PAY-02 / FR-043).
    All monetary math uses Decimal rounded ROUND_HALF_UP to 0.01.
    """

    @staticmethod
    def _build_sale_metadata(order: Order, item: OrderItem) -> dict:
        return {
            'order_number': order.order_number,
            'product_id': item.product_id,
            'product_name': item.product.name if item.product_id else '',
            'quantity': item.quantity,
            'unit_price': str(quantize_money(item.price)),
            'cod_collected_at': item.cod_collected_at.isoformat() if item.cod_collected_at else None,
        }

    @staticmethod
    @transaction.atomic
    def record_sale_entry_for_item(item_or_id) -> FarmerSettlementEntry | None:
        """
        Idempotently record a sale_credit ledger entry for an eligible delivered OrderItem:
        - Online/UPI orders with payment_status in ('paid', 'partially_refunded') -> platform_payout / eligible
        - COD orders with explicit cod_collected=True -> direct_cod / direct_settled
        Never creates duplicate entries under concurrent triggers.
        """
        item_id = item_or_id.pk if hasattr(item_or_id, 'pk') else int(item_or_id)
        item = (
            OrderItem.objects.select_for_update(of=('self',))
            .select_related('order', 'product', 'farmer')
            .filter(pk=item_id)
            .first()
        )
        if not item or item.status != 'delivered':
            return None

        order = item.order
        if order.payment_method in ('online', 'upi'):
            if order.payment_status not in VERIFIED_ONLINE_STATUSES:
                return None
            settlement_mode = 'platform_payout'
            entry_status = 'eligible'
            payment_channel = order.payment_method
        elif order.payment_method == 'cod':
            if not item.cod_collected:
                return None
            settlement_mode = 'direct_cod'
            entry_status = 'direct_settled'
            payment_channel = 'cod'
        else:
            return None

        idem_key = f'sale:item:{item.id}'
        existing = FarmerSettlementEntry.objects.filter(idempotency_key=idem_key).first()
        if existing:
            return existing

        gross = quantize_money(Decimal(str(item.price)) * Decimal(str(item.quantity)))
        if gross <= ZERO:
            return None

        commission_rate = get_platform_commission_rate()
        commission_amount = quantize_money(gross * commission_rate / HUNDRED)
        net_amount = quantize_money(gross - commission_amount)

        try:
            with transaction.atomic():
                return FarmerSettlementEntry.objects.create(
                    farmer_id=item.farmer_id,
                    order_id=order.id,
                    order_item_id=item.id,
                    entry_type='sale_credit',
                    payment_channel=payment_channel,
                    settlement_mode=settlement_mode,
                    gross_amount=gross,
                    commission_rate=commission_rate,
                    commission_amount=commission_amount,
                    net_amount=net_amount,
                    status=entry_status,
                    idempotency_key=idem_key,
                    metadata=PayoutService._build_sale_metadata(order, item),
                )
        except IntegrityError:
            return FarmerSettlementEntry.objects.filter(idempotency_key=idem_key).first()

    @staticmethod
    @transaction.atomic
    def record_refund_debit_entry(refund_or_id) -> FarmerSettlementEntry | None:
        """
        Idempotently record a refund_debit ledger entry ONLY when the refunded item
        already has a sale_credit entry on the ledger. Preserves the original sale
        entry's commission_rate snapshot and caps gross debit to remaining un-refunded gross.
        Already-paid payout batches are NEVER mutated; post-payout refunds stay eligible
        as negative carryforward adjustments.
        """
        refund_id = refund_or_id.pk if hasattr(refund_or_id, 'pk') else int(refund_or_id)
        refund = (
            Refund.objects.select_for_update(of=('self',))
            .select_related('order', 'order_item', 'order_item__product')
            .filter(pk=refund_id)
            .first()
        )
        if not refund or refund.status != 'processed' or not refund.order_item_id:
            return None

        idem_key = f'refund:ref:{refund.id}'
        existing = FarmerSettlementEntry.objects.filter(idempotency_key=idem_key).first()
        if existing:
            return existing

        sale_entry = (
            FarmerSettlementEntry.objects.select_for_update()
            .filter(
                order_item_id=refund.order_item_id,
                entry_type='sale_credit',
            )
            .first()
        )
        if not sale_entry:
            # Item was refunded prior to ever entering the farmer's payout ledger (e.g., pre-delivery cancel).
            return None

        prior_refund_gross = (
            FarmerSettlementEntry.objects.filter(
                order_item_id=refund.order_item_id,
                entry_type='refund_debit',
            ).aggregate(total=Sum('gross_amount'))['total']
            or ZERO
        )
        # prior_refund_gross is negative or zero.
        remaining_gross = max(ZERO, quantize_money(sale_entry.gross_amount + prior_refund_gross))
        refund_gross = min(quantize_money(refund.amount), remaining_gross)
        if refund_gross <= ZERO:
            return None

        # Preserve original commission snapshot so rate changes never skew refunds.
        orig_rate = quantize_money(sale_entry.commission_rate)
        orig_commission_remaining = max(
            ZERO,
            quantize_money(
                sale_entry.commission_amount
                + (
                    FarmerSettlementEntry.objects.filter(
                        order_item_id=refund.order_item_id,
                        entry_type='refund_debit',
                    ).aggregate(total=Sum('commission_amount'))['total']
                    or ZERO
                )
            ),
        )
        if refund_gross == remaining_gross:
            refund_commission = orig_commission_remaining
        else:
            refund_commission = min(
                quantize_money(refund_gross * orig_rate / HUNDRED),
                orig_commission_remaining,
            )
        refund_net = quantize_money(refund_gross - refund_commission)

        is_direct_cod = sale_entry.settlement_mode == 'direct_cod'
        entry_status = 'direct_settled' if is_direct_cod else 'eligible'
        post_payout = sale_entry.status in ('batched', 'paid')

        metadata = {
            'order_number': refund.order.order_number,
            'product_id': refund.order_item.product_id if refund.order_item else None,
            'product_name': (
                refund.order_item.product.name
                if refund.order_item and refund.order_item.product_id
                else ''
            ),
            'refund_id': refund.id,
            'provider_refund_id': refund.provider_refund_id or '',
            'reason': refund.reason or '',
            'post_payout': post_payout,
            'original_sale_entry_id': sale_entry.id,
            'original_batch_id': sale_entry.payout_batch_id,
        }

        try:
            with transaction.atomic():
                return FarmerSettlementEntry.objects.create(
                    farmer_id=sale_entry.farmer_id,
                    order_id=sale_entry.order_id,
                    order_item_id=sale_entry.order_item_id,
                    refund_id=refund.id,
                    entry_type='refund_debit',
                    payment_channel=sale_entry.payment_channel,
                    settlement_mode=sale_entry.settlement_mode,
                    gross_amount=-refund_gross,
                    commission_rate=orig_rate,
                    commission_amount=-refund_commission,
                    net_amount=-refund_net,
                    status=entry_status,
                    idempotency_key=idem_key,
                    metadata=metadata,
                )
        except IntegrityError:
            return FarmerSettlementEntry.objects.filter(idempotency_key=idem_key).first()

    @staticmethod
    def get_farmer_summary(farmer_id: int) -> dict:
        qs = FarmerSettlementEntry.objects.filter(farmer_id=farmer_id)
        online_qs = qs.filter(settlement_mode='platform_payout')
        cod_qs = qs.filter(settlement_mode='direct_cod')

        raw_eligible_net = quantize_money(
            online_qs.filter(status='eligible').aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        eligible_online_balance = max(ZERO, raw_eligible_net)
        adjustment_carryforward = abs(min(ZERO, raw_eligible_net))

        batched_amount = quantize_money(
            online_qs.filter(status='batched').aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        paid_out_total = quantize_money(
            online_qs.filter(status='paid').aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        cod_collected_total = quantize_money(
            cod_qs.aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        commission_total = quantize_money(
            qs.aggregate(total=Sum('commission_amount'))['total'] or ZERO
        )
        refund_debit_total = quantize_money(
            qs.filter(entry_type='refund_debit').aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        gross_sales_total = quantize_money(
            qs.filter(entry_type='sale_credit').aggregate(total=Sum('gross_amount'))['total'] or ZERO
        )

        return {
            'farmer_id': farmer_id,
            'commission_rate_default': str(get_platform_commission_rate()),
            'eligible_online_balance': str(eligible_online_balance),
            'raw_eligible_balance': str(raw_eligible_net),
            'adjustment_carryforward': str(adjustment_carryforward),
            'batched_amount': str(batched_amount),
            'paid_out_total': str(paid_out_total),
            'cod_collected_total': str(cod_collected_total),
            'gross_sales_total': str(gross_sales_total),
            'commission_total': str(commission_total),
            'refund_debit_total': str(refund_debit_total),
            'eligible_entry_count': online_qs.filter(status='eligible').count(),
            'active_batch_count': FarmerPayoutBatch.objects.filter(
                farmer_id=farmer_id,
                status__in=('draft', 'approved'),
            ).count(),
            'paid_batch_count': FarmerPayoutBatch.objects.filter(
                farmer_id=farmer_id,
                status='paid',
            ).count(),
        }

    @staticmethod
    def get_eligible_farmers_summary() -> list[dict]:
        rows = (
            FarmerSettlementEntry.objects.filter(
                settlement_mode='platform_payout',
                status='eligible',
            )
            .values(
                'farmer_id',
                'farmer__username',
                'farmer__first_name',
                'farmer__last_name',
                'farmer__email',
            )
            .annotate(
                entry_count=Count('id'),
                gross_total=Sum('gross_amount'),
                commission_total=Sum('commission_amount'),
                net_payable=Sum('net_amount'),
                refund_debit_total=Sum('net_amount', filter=Q(entry_type='refund_debit')),
            )
            .order_by('-net_payable', 'farmer_id')
        )
        results = []
        for row in rows:
            raw_net = quantize_money(row['net_payable'] or ZERO)
            full_name = f"{row['farmer__first_name']} {row['farmer__last_name']}".strip() or row['farmer__username']
            results.append({
                'farmer_id': row['farmer_id'],
                'farmer_username': row['farmer__username'],
                'farmer_name': full_name,
                'farmer_email': row['farmer__email'],
                'entry_count': row['entry_count'],
                'gross_total': str(quantize_money(row['gross_total'] or ZERO)),
                'commission_total': str(quantize_money(row['commission_total'] or ZERO)),
                'refund_debit_total': str(quantize_money(row['refund_debit_total'] or ZERO)),
                'net_payable': str(raw_net),
                'can_create_batch': raw_net > ZERO,
            })
        return results

    @staticmethod
    @transaction.atomic
    def create_batch(
        *,
        admin_user,
        farmer_id: int,
        entry_ids: list[int] | None = None,
        payout_method: str = 'manual_bank',
        notes: str = '',
        request=None,
    ) -> FarmerPayoutBatch:
        if not is_admin_user(admin_user):
            raise PermissionDenied('Only administrators can create payout batches.')

        valid_methods = {choice[0] for choice in FarmerPayoutBatch.METHOD_CHOICES}
        if payout_method not in valid_methods:
            raise ValidationError(f"Invalid payout_method. Allowed: {', '.join(sorted(valid_methods))}.")

        qs = FarmerSettlementEntry.objects.select_for_update().filter(
            farmer_id=farmer_id,
            settlement_mode='platform_payout',
            status='eligible',
        ).order_by('id')

        if entry_ids is not None:
            if not isinstance(entry_ids, list) or not entry_ids:
                raise ValidationError('entry_ids must be a non-empty list when provided.')
            unique_ids = sorted({int(eid) for eid in entry_ids})
            entries = list(qs.filter(id__in=unique_ids))
            if len(entries) != len(unique_ids):
                raise ValidationError(
                    'One or more selected entries are unavailable, already batched, COD-only, or belong to another farmer.'
                )
        else:
            entries = list(qs)

        if not entries:
            raise ValidationError('No eligible online/UPI settlement entries found for this farmer.')

        gross_total = quantize_money(sum((e.gross_amount for e in entries if e.entry_type == 'sale_credit'), ZERO))
        commission_total = quantize_money(sum((e.commission_amount for e in entries), ZERO))
        refund_debit_total = quantize_money(sum((e.net_amount for e in entries if e.entry_type == 'refund_debit'), ZERO))
        net_payout = quantize_money(sum((e.net_amount for e in entries), ZERO))

        if net_payout <= ZERO:
            raise ValidationError(
                f'Cannot create payout batch with non-positive net payout amount (INR {net_payout}).'
            )

        batch = FarmerPayoutBatch.objects.create(
            farmer_id=farmer_id,
            status='draft',
            payout_method=payout_method,
            gross_total=gross_total,
            commission_total=commission_total,
            refund_debit_total=refund_debit_total,
            net_payout_amount=net_payout,
            notes=(notes or '').strip(),
            created_by=admin_user,
        )

        entry_pks = [e.id for e in entries]
        FarmerSettlementEntry.objects.filter(id__in=entry_pks).update(
            status='batched',
            payout_batch=batch,
        )

        AdminAuditService.record(
            actor=admin_user,
            action='payout_batch_created',
            target_type='FarmerPayoutBatch',
            target_id=batch.id,
            target_label=batch.batch_number,
            reason=notes or '',
            metadata={
                'farmer_id': farmer_id,
                'entry_count': len(entry_pks),
                'net_payout_amount': str(net_payout),
                'payout_method': payout_method,
            },
            request=request,
        )
        return batch

    @staticmethod
    @transaction.atomic
    def approve_batch(*, batch_id: int, admin_user, request=None) -> FarmerPayoutBatch:
        if not is_admin_user(admin_user):
            raise PermissionDenied('Only administrators can approve payout batches.')

        batch = FarmerPayoutBatch.objects.select_for_update(of=('self',)).select_related('farmer').get(pk=batch_id)
        if batch.status != 'draft':
            raise ValidationError(f'Only draft batches can be approved (current status: {batch.status}).')
        if batch.net_payout_amount <= ZERO:
            raise ValidationError('Cannot approve a payout batch with non-positive net payout amount.')

        batch.status = 'approved'
        batch.approved_by = admin_user
        batch.approved_at = timezone.now()
        batch.save(update_fields=['status', 'approved_by', 'approved_at', 'updated_at'])

        AdminAuditService.record(
            actor=admin_user,
            action='payout_batch_approved',
            target_type='FarmerPayoutBatch',
            target_id=batch.id,
            target_label=batch.batch_number,
            metadata={
                'farmer_id': batch.farmer_id,
                'net_payout_amount': str(batch.net_payout_amount),
            },
            request=request,
        )
        NotificationService.notify_user(
            user=batch.farmer,
            notification_type='payment_update',
            title=f"Payout Approved: {batch.batch_number}",
            message=f"Your payout batch of INR {batch.net_payout_amount} has been approved for disbursement.",
            content_object=batch,
            data={
                'kind': 'payout_approved',
                'batch_id': batch.id,
                'batch_number': batch.batch_number,
            },
            dedupe_key=f'payout_approved_{batch.id}',
        )
        return batch

    @staticmethod
    @transaction.atomic
    def mark_batch_paid(
        *,
        batch_id: int,
        admin_user,
        external_reference: str = '',
        notes: str = '',
        request=None,
    ) -> FarmerPayoutBatch:
        if not is_admin_user(admin_user):
            raise PermissionDenied('Only administrators can mark payout batches as paid.')

        batch = FarmerPayoutBatch.objects.select_for_update(of=('self',)).select_related('farmer').get(pk=batch_id)
        if batch.status == 'paid':
            raise ValidationError('This payout batch has already been marked as paid.')
        if batch.status != 'approved':
            raise ValidationError(f'Only approved batches can be marked as paid (current status: {batch.status}).')

        cleaned_ref = (external_reference or '').strip()
        if batch.payout_method in ('manual_bank', 'upi_manual') and not cleaned_ref:
            raise ValidationError('Payment reference (UTR/UPI ref) is required for manual payouts.')
        if batch.payout_method == 'sandbox' and not cleaned_ref:
            cleaned_ref = f'SBX-{batch.batch_number}'

        entries = list(
            FarmerSettlementEntry.objects.select_for_update().filter(payout_batch=batch)
        )
        if not entries:
            raise ValidationError('Payout batch contains no linked settlement entries.')

        batch_net = quantize_money(sum((e.net_amount for e in entries), ZERO))
        if batch_net <= ZERO:
            raise ValidationError('Cannot settle a payout batch with non-positive net payout amount.')

        now = timezone.now()
        batch.status = 'paid'
        batch.external_reference = cleaned_ref[:120]
        if notes:
            batch.notes = f"{batch.notes}\n{notes.strip()}".strip() if batch.notes else notes.strip()
        batch.paid_by = admin_user
        batch.paid_at = now
        batch.save(update_fields=['status', 'external_reference', 'notes', 'paid_by', 'paid_at', 'updated_at'])

        FarmerSettlementEntry.objects.filter(payout_batch=batch).update(status='paid')

        AdminAuditService.record(
            actor=admin_user,
            action='payout_batch_paid',
            target_type='FarmerPayoutBatch',
            target_id=batch.id,
            target_label=batch.batch_number,
            reason=notes or '',
            metadata={
                'farmer_id': batch.farmer_id,
                'net_payout_amount': str(batch.net_payout_amount),
                'payout_method': batch.payout_method,
                'external_reference': batch.external_reference,
            },
            request=request,
        )
        NotificationService.notify_user(
            user=batch.farmer,
            notification_type='payment_update',
            title=f"Payout Settled: {batch.batch_number}",
            message=(
                f"INR {batch.net_payout_amount} has been marked as paid "
                f"(Ref: {batch.external_reference})."
            ),
            content_object=batch,
            data={
                'kind': 'payout_paid',
                'batch_id': batch.id,
                'batch_number': batch.batch_number,
                'external_reference': batch.external_reference,
            },
            dedupe_key=f'payout_paid_{batch.id}',
        )
        return batch

    @staticmethod
    @transaction.atomic
    def release_batch(
        *,
        batch_id: int,
        admin_user,
        target_status: str,
        reason: str = '',
        request=None,
    ) -> FarmerPayoutBatch:
        """
        Fail or cancel a draft/approved batch and atomically release all linked
        entries back to 'eligible' so funds can be re-batched cleanly.
        Paid batches are strictly immutable and rejected here.
        """
        if not is_admin_user(admin_user):
            raise PermissionDenied('Only administrators can update payout batches.')
        if target_status not in ('failed', 'cancelled'):
            raise ValidationError('Invalid target status.')

        batch = FarmerPayoutBatch.objects.select_for_update(of=('self',)).select_related('farmer').get(pk=batch_id)
        if batch.status == 'paid':
            raise ValidationError('Paid payout batches are immutable and cannot be failed or cancelled.')
        if target_status == 'failed' and batch.status != 'approved':
            raise ValidationError('Only approved payout batches can be marked as failed.')
        if target_status == 'cancelled' and batch.status not in ('draft', 'approved'):
            raise ValidationError(f'Cannot cancel a batch in status {batch.status}.')

        cleaned_reason = (reason or '').strip()
        if target_status == 'failed' and not cleaned_reason:
            raise ValidationError('A failure_reason is required when marking a payout batch as failed.')

        released_count = FarmerSettlementEntry.objects.select_for_update().filter(
            payout_batch=batch
        ).update(
            status='eligible',
            payout_batch=None,
        )

        batch.status = target_status
        if target_status == 'failed':
            batch.failure_reason = cleaned_reason
        elif cleaned_reason:
            batch.notes = f"{batch.notes}\n{cleaned_reason}".strip() if batch.notes else cleaned_reason
        batch.save(update_fields=['status', 'failure_reason', 'notes', 'updated_at'])

        AdminAuditService.record(
            actor=admin_user,
            action=f'payout_batch_{target_status}',
            target_type='FarmerPayoutBatch',
            target_id=batch.id,
            target_label=batch.batch_number,
            reason=cleaned_reason,
            metadata={
                'farmer_id': batch.farmer_id,
                'released_entry_count': released_count,
                'net_payout_amount': str(batch.net_payout_amount),
            },
            request=request,
        )
        if target_status == 'failed':
            NotificationService.notify_user(
                user=batch.farmer,
                notification_type='payment_update',
                title=f"Payout Delayed: {batch.batch_number}",
                message=(
                    f"Payout batch {batch.batch_number} (INR {batch.net_payout_amount}) failed "
                    f"and funds have returned to your eligible balance."
                ),
                content_object=batch,
                data={
                    'kind': 'payout_failed',
                    'batch_id': batch.id,
                    'batch_number': batch.batch_number,
                },
                dedupe_key=f'payout_failed_{batch.id}',
            )
        return batch

    @staticmethod
    def get_reconciliation_summary() -> dict:
        from analytics.services import get_net_order_revenue_expression, get_verified_collected_orders_queryset

        verified_orders = get_verified_collected_orders_queryset(Order.objects.all())
        verified_order_net = quantize_money(
            verified_orders.aggregate(total=Sum(get_net_order_revenue_expression()))['total'] or ZERO
        )
        tx_paid_total = quantize_money(
            PaymentTransaction.objects.filter(status='paid').aggregate(total=Sum('amount'))['total'] or ZERO
        )
        refund_processed_total = quantize_money(
            Refund.objects.filter(status='processed').aggregate(total=Sum('amount'))['total'] or ZERO
        )

        online_qs = FarmerSettlementEntry.objects.filter(settlement_mode='platform_payout')
        cod_qs = FarmerSettlementEntry.objects.filter(settlement_mode='direct_cod')

        ledger_online_gross = quantize_money(
            online_qs.filter(entry_type='sale_credit').aggregate(total=Sum('gross_amount'))['total'] or ZERO
        )
        ledger_online_refunds = quantize_money(
            online_qs.filter(entry_type='refund_debit').aggregate(total=Sum('gross_amount'))['total'] or ZERO
        )
        ledger_online_commission = quantize_money(
            online_qs.aggregate(total=Sum('commission_amount'))['total'] or ZERO
        )
        ledger_online_net = quantize_money(
            online_qs.aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        ledger_online_eligible = quantize_money(
            online_qs.filter(status='eligible').aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        ledger_online_batched = quantize_money(
            online_qs.filter(status='batched').aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        ledger_online_paid = quantize_money(
            online_qs.filter(status='paid').aggregate(total=Sum('net_amount'))['total'] or ZERO
        )
        ledger_cod_total = quantize_money(
            cod_qs.aggregate(total=Sum('net_amount'))['total'] or ZERO
        )

        # Delivered & verified orders whose items are not yet in the ledger (e.g., pre-feature historical rows)
        unbackfilled_online_items = (
            OrderItem.objects.filter(
                status='delivered',
                order__payment_method__in=('online', 'upi'),
                order__payment_status__in=VERIFIED_ONLINE_STATUSES,
            )
            .exclude(settlement_entries__entry_type='sale_credit')
            .count()
        )
        unbackfilled_cod_items = (
            OrderItem.objects.filter(
                status='delivered',
                order__payment_method='cod',
                cod_collected=True,
            )
            .exclude(settlement_entries__entry_type='sale_credit')
            .count()
        )

        ledger_total_net_plus_commission = quantize_money(
            ledger_online_net + ledger_online_commission + ledger_cod_total
        )
        discrepancy = quantize_money(verified_order_net - ledger_total_net_plus_commission)

        return {
            'commission_rate_default': str(get_platform_commission_rate()),
            'verified_orders_net': str(verified_order_net),
            'transactions_paid_total': str(tx_paid_total),
            'refunds_processed_total': str(refund_processed_total),
            'ledger_online_gross': str(ledger_online_gross),
            'ledger_online_refunds': str(ledger_online_refunds),
            'ledger_online_commission': str(ledger_online_commission),
            'ledger_online_net': str(ledger_online_net),
            'ledger_online_eligible': str(ledger_online_eligible),
            'ledger_online_batched': str(ledger_online_batched),
            'ledger_online_paid': str(ledger_online_paid),
            'ledger_cod_direct_total': str(ledger_cod_total),
            'unbackfilled_online_items': unbackfilled_online_items,
            'unbackfilled_cod_items': unbackfilled_cod_items,
            'verified_vs_ledger_discrepancy': str(discrepancy),
            'in_sync': (
                discrepancy == ZERO
                and unbackfilled_online_items == 0
                and unbackfilled_cod_items == 0
            ),
        }

    @staticmethod
    def backfill_historical_ledger(*, dry_run: bool = False) -> dict:
        """
        Idempotently scan delivered verified online/UPI items, COD-collected items,
        and processed refunds for those items. Safe to re-run repeatedly.
        """
        online_items = OrderItem.objects.filter(
            status='delivered',
            order__payment_method__in=('online', 'upi'),
            order__payment_status__in=VERIFIED_ONLINE_STATUSES,
        ).exclude(settlement_entries__entry_type='sale_credit')

        cod_items = OrderItem.objects.filter(
            status='delivered',
            order__payment_method='cod',
            cod_collected=True,
        ).exclude(settlement_entries__entry_type='sale_credit')

        candidate_online_ids = list(online_items.values_list('id', flat=True).order_by('id'))
        candidate_cod_ids = list(cod_items.values_list('id', flat=True).order_by('id'))

        if dry_run:
            candidate_refund_ids = list(
                Refund.objects.filter(
                    status='processed',
                    order_item_id__in=(candidate_online_ids + candidate_cod_ids),
                    settlement_entry__isnull=True,
                )
                .values_list('id', flat=True)
                .order_by('id')
            )
            return {
                'dry_run': True,
                'online_created': 0,
                'cod_created': 0,
                'refund_debits_created': 0,
                'online_candidates': len(candidate_online_ids),
                'cod_candidates': len(candidate_cod_ids),
                'refund_candidates': len(candidate_refund_ids),
            }

        online_created = 0
        for item_id in candidate_online_ids:
            if PayoutService.record_sale_entry_for_item(item_id):
                online_created += 1

        cod_created = 0
        for item_id in candidate_cod_ids:
            if PayoutService.record_sale_entry_for_item(item_id):
                cod_created += 1

        refund_ids = list(
            Refund.objects.filter(
                status='processed',
                order_item__isnull=False,
                settlement_entry__isnull=True,
            )
            .values_list('id', flat=True)
            .order_by('id')
        )
        refund_debits_created = 0
        for refund_id in refund_ids:
            if PayoutService.record_refund_debit_entry(refund_id):
                refund_debits_created += 1

        return {
            'dry_run': False,
            'online_created': online_created,
            'cod_created': cod_created,
            'refund_debits_created': refund_debits_created,
            'online_candidates': len(candidate_online_ids),
            'cod_candidates': len(candidate_cod_ids),
            'refund_candidates': len(refund_ids),
        }
