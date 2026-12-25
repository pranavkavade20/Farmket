from decimal import Decimal
import uuid
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient

from accounts.models import AdminAuditLog, User
from notifications.models import Notification
from orders.models import (
    FarmerSettlementEntry,
    Order,
    OrderItem,
    PaymentTransaction,
    Refund,
)
from products.models import Category, Product
from services.order_service import OrderService
from services.payout_service import PayoutService


class FarmerPayoutLedgerTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username='admin_payout',
            email='admin_payout@farmket.test',
            password='Password@123',
            user_type='admin',
            is_staff=True,
        )
        self.farmer1 = User.objects.create_user(
            username='farmer_one',
            email='farmer1@farmket.test',
            password='Password@123',
            user_type='farmer',
            first_name='Ramesh',
            last_name='Patil',
        )
        self.farmer2 = User.objects.create_user(
            username='farmer_two',
            email='farmer2@farmket.test',
            password='Password@123',
            user_type='farmer',
            first_name='Sita',
            last_name='Desai',
        )
        self.buyer = User.objects.create_user(
            username='buyer_payout',
            email='buyer_payout@farmket.test',
            password='Password@123',
            user_type='buyer',
        )
        self.category = Category.objects.create(name='Vegetables', slug='vegetables')
        self.product1 = Product.objects.create(
            farmer=self.farmer1,
            category=self.category,
            name='Tomatoes',
            slug='tomatoes-payout',
            description='Fresh',
            price=Decimal('100.00'),
            stock_quantity=50,
            unit='kg',
            is_available=True,
        )
        self.product2 = Product.objects.create(
            farmer=self.farmer2,
            category=self.category,
            name='=FormulaOnion',
            slug='onions-payout',
            description='Fresh',
            price=Decimal('200.00'),
            stock_quantity=50,
            unit='kg',
            is_available=True,
        )
        self.client = APIClient()

    def _create_online_order_item(self, farmer, product, quantity=2, price=Decimal('100.00'), item_status='shipped', payment_status='paid'):
        total = price * quantity
        order = Order.objects.create(
            buyer=self.buyer,
            payment_method='online',
            payment_status=payment_status,
            paid_at=timezone.now() if payment_status == 'paid' else None,
            status='shipped' if item_status == 'shipped' else item_status,
            total_amount=total,
            delivery_address='Pune, MH',
        )
        tx = PaymentTransaction.objects.create(
            order=order,
            buyer=self.buyer,
            provider='sandbox',
            payment_method='online',
            provider_order_id=f'sbx_ord_{uuid.uuid4().hex[:10]}',
            provider_payment_id=f'sbx_pay_{uuid.uuid4().hex[:10]}',
            amount=total,
            currency='INR',
            status='paid' if payment_status == 'paid' else 'created',
            idempotency_key=f'tx_{uuid.uuid4().hex[:16]}',
        )
        item = OrderItem.objects.create(
            order=order,
            product=product,
            farmer=farmer,
            quantity=quantity,
            price=price,
            status=item_status,
        )
        return order, item, tx

    def _create_cod_order_item(self, farmer, product, quantity=3, price=Decimal('100.00')):
        total = price * quantity
        order = Order.objects.create(
            buyer=self.buyer,
            payment_method='cod',
            payment_status='cod_pending',
            status='delivered',
            total_amount=total,
            delivery_address='Nashik, MH',
        )
        item = OrderItem.objects.create(
            order=order,
            product=product,
            farmer=farmer,
            quantity=quantity,
            price=price,
            status='delivered',
        )
        return order, item

    def test_online_delivery_creates_ledger_with_zero_default_commission_and_idempotency(self):
        order, item, _ = self._create_online_order_item(self.farmer1, self.product1, quantity=4, price=Decimal('125.00'))
        OrderService.transition_order_item_status(item.id, 'delivered', self.buyer)

        # Duplicate call must NOT create a second entry
        PayoutService.record_sale_entry_for_item(item)

        entries = FarmerSettlementEntry.objects.filter(order_item=item, entry_type='sale_credit')
        self.assertEqual(entries.count(), 1)
        entry = entries.first()
        self.assertEqual(entry.settlement_mode, 'platform_payout')
        self.assertEqual(entry.status, 'eligible')
        self.assertEqual(entry.gross_amount, Decimal('500.00'))
        self.assertEqual(entry.commission_rate, Decimal('0.00'))
        self.assertEqual(entry.commission_amount, Decimal('0.00'))
        self.assertEqual(entry.net_amount, Decimal('500.00'))

    def test_cod_collection_records_direct_settled_excluded_from_online_payable(self):
        order, item = self._create_cod_order_item(self.farmer1, self.product1, quantity=3, price=Decimal('100.00'))
        # Before confirmation, no ledger entry exists
        self.assertEqual(FarmerSettlementEntry.objects.filter(order_item=item).count(), 0)

        OrderService.confirm_cod_collection(order.id, self.farmer1)
        entries = FarmerSettlementEntry.objects.filter(order_item=item)
        self.assertEqual(entries.count(), 1)
        entry = entries.first()
        self.assertEqual(entry.settlement_mode, 'direct_cod')
        self.assertEqual(entry.status, 'direct_settled')
        self.assertEqual(entry.net_amount, Decimal('300.00'))

        summary = PayoutService.get_farmer_summary(self.farmer1.id)
        self.assertEqual(summary['eligible_online_balance'], '0.00')
        self.assertEqual(summary['cod_collected_total'], '300.00')

        # Attempting to batch COD-only entries fails
        with self.assertRaises(ValidationError):
            PayoutService.create_batch(admin_user=self.admin, farmer_id=self.farmer1.id)

    @override_settings(PLATFORM_COMMISSION_RATE=Decimal('5.00'))
    def test_commission_snapshot_immutable_and_partial_refund_preserves_rate(self):
        order, item, tx = self._create_online_order_item(self.farmer1, self.product1, quantity=2, price=Decimal('200.00'))
        OrderService.transition_order_item_status(item.id, 'delivered', self.buyer)
        sale = FarmerSettlementEntry.objects.get(order_item=item, entry_type='sale_credit')
        self.assertEqual(sale.gross_amount, Decimal('400.00'))
        self.assertEqual(sale.commission_rate, Decimal('5.00'))
        self.assertEqual(sale.commission_amount, Decimal('20.00'))
        self.assertEqual(sale.net_amount, Decimal('380.00'))

        # Change commission rate AFTER sale; refund must still use 5.00% snapshot!
        with override_settings(PLATFORM_COMMISSION_RATE=Decimal('12.50')):
            refund = Refund.objects.create(
                order=order,
                order_item=item,
                payment_transaction=tx,
                initiated_by=self.admin,
                amount=Decimal('100.00'),
                reason='Partial quality issue',
                status='processed',
                idempotency_key=f'rfnd_test_{uuid.uuid4().hex[:8]}',
            )
            debit = PayoutService.record_refund_debit_entry(refund)
            # Duplicate call must be idempotent
            debit_dup = PayoutService.record_refund_debit_entry(refund)
            self.assertEqual(debit.id, debit_dup.id)

            self.assertEqual(debit.commission_rate, Decimal('5.00'))
            self.assertEqual(debit.gross_amount, Decimal('-100.00'))
            self.assertEqual(debit.commission_amount, Decimal('-5.00'))
            self.assertEqual(debit.net_amount, Decimal('-95.00'))

            sale.refresh_from_db()
            self.assertEqual(sale.commission_rate, Decimal('5.00'))
            summary = PayoutService.get_farmer_summary(self.farmer1.id)
            self.assertEqual(summary['eligible_online_balance'], '285.00')

    def test_pre_delivery_refund_creates_no_orphan_debit(self):
        order, item, tx = self._create_online_order_item(
            self.farmer1, self.product1, quantity=1, price=Decimal('150.00'), item_status='cancelled'
        )
        refund = Refund.objects.create(
            order=order,
            order_item=item,
            payment_transaction=tx,
            initiated_by=self.admin,
            amount=Decimal('150.00'),
            reason='Cancelled before ship',
            status='processed',
            idempotency_key=f'rfnd_pre_{uuid.uuid4().hex[:8]}',
        )
        result = PayoutService.record_refund_debit_entry(refund)
        self.assertIsNone(result)
        self.assertEqual(FarmerSettlementEntry.objects.filter(order_item=item).count(), 0)

    def test_batch_lifecycle_paid_immutable_and_post_payout_refund_carryforward(self):
        order, item, tx = self._create_online_order_item(self.farmer1, self.product1, quantity=3, price=Decimal('100.00'))
        OrderService.transition_order_item_status(item.id, 'delivered', self.buyer)

        batch = PayoutService.create_batch(
            admin_user=self.admin,
            farmer_id=self.farmer1.id,
            payout_method='manual_bank',
            notes='Weekly cycle',
        )
        self.assertEqual(batch.status, 'draft')
        self.assertEqual(batch.net_payout_amount, Decimal('300.00'))
        self.assertTrue(AdminAuditLog.objects.filter(action='payout_batch_created', target_id=batch.id).exists())

        # Cannot create a second batch while entries are already batched
        with self.assertRaises(ValidationError):
            PayoutService.create_batch(admin_user=self.admin, farmer_id=self.farmer1.id)

        batch = PayoutService.approve_batch(batch_id=batch.id, admin_user=self.admin)
        self.assertEqual(batch.status, 'approved')
        self.assertTrue(Notification.objects.filter(user=self.farmer1, data__kind='payout_approved').exists())

        # Fail releases entries back to eligible
        batch = PayoutService.release_batch(
            batch_id=batch.id,
            admin_user=self.admin,
            target_status='failed',
            reason='NEFT rejected',
        )
        self.assertEqual(batch.status, 'failed')
        self.assertEqual(FarmerSettlementEntry.objects.get(order_item=item).status, 'eligible')

        # Re-batch, approve, enforce reference for manual bank, then mark paid
        batch2 = PayoutService.create_batch(admin_user=self.admin, farmer_id=self.farmer1.id, payout_method='manual_bank')
        batch2 = PayoutService.approve_batch(batch_id=batch2.id, admin_user=self.admin)
        with self.assertRaises(ValidationError):
            PayoutService.mark_batch_paid(batch_id=batch2.id, admin_user=self.admin, external_reference='')

        batch2 = PayoutService.mark_batch_paid(
            batch_id=batch2.id,
            admin_user=self.admin,
            external_reference='UTR123456789',
        )
        self.assertEqual(batch2.status, 'paid')
        self.assertEqual(FarmerSettlementEntry.objects.get(order_item=item).status, 'paid')

        # Paid batch cannot be cancelled/failed
        with self.assertRaises(ValidationError):
            PayoutService.release_batch(batch_id=batch2.id, admin_user=self.admin, target_status='cancelled')

        # Post-payout full refund MUST NOT corrupt the paid batch
        refund = Refund.objects.create(
            order=order,
            order_item=item,
            payment_transaction=tx,
            initiated_by=self.admin,
            amount=Decimal('300.00'),
            reason='Post-delivery dispute',
            status='processed',
            idempotency_key=f'rfnd_post_{uuid.uuid4().hex[:8]}',
        )
        debit = PayoutService.record_refund_debit_entry(refund)
        self.assertTrue(debit.metadata['post_payout'])
        batch2.refresh_from_db()
        self.assertEqual(batch2.status, 'paid')
        self.assertEqual(batch2.net_payout_amount, Decimal('300.00'))

        summary = PayoutService.get_farmer_summary(self.farmer1.id)
        self.assertEqual(summary['eligible_online_balance'], '0.00')
        self.assertEqual(summary['adjustment_carryforward'], '300.00')
        self.assertEqual(summary['paid_out_total'], '300.00')

        # Negative eligible balance cannot create a payout batch
        with self.assertRaises(ValidationError):
            PayoutService.create_batch(admin_user=self.admin, farmer_id=self.farmer1.id)

    def test_rbac_cross_farmer_protection_reconciliation_and_csv_sanitization(self):
        _, item1, _ = self._create_online_order_item(self.farmer1, self.product1, quantity=2, price=Decimal('100.00'))
        OrderService.transition_order_item_status(item1.id, 'delivered', self.buyer)
        _, item2, _ = self._create_online_order_item(self.farmer2, self.product2, quantity=1, price=Decimal('200.00'))
        OrderService.transition_order_item_status(item2.id, 'delivered', self.buyer)

        batch1 = PayoutService.create_batch(admin_user=self.admin, farmer_id=self.farmer1.id, payout_method='sandbox')

        # Buyer blocked from all payout endpoints
        self.client.force_authenticate(user=self.buyer)
        self.assertEqual(self.client.get('/api/orders/payouts/summary/').status_code, 403)
        self.assertEqual(self.client.get('/api/orders/payouts/ledger/').status_code, 403)
        self.assertEqual(self.client.get('/api/orders/admin/payouts/reconciliation/').status_code, 403)

        # Farmer2 cannot view Farmer1's batch or Admin endpoints
        self.client.force_authenticate(user=self.farmer2)
        self.assertEqual(self.client.get(f'/api/orders/payouts/batches/{batch1.id}/').status_code, 403)
        self.assertEqual(self.client.get('/api/orders/admin/payouts/eligible-farmers/').status_code, 403)
        own_ledger = self.client.get('/api/orders/payouts/ledger/')
        self.assertEqual(own_ledger.status_code, 200)
        self.assertEqual(own_ledger.data['count'], 1)
        self.assertEqual(own_ledger.data['results'][0]['farmer'], self.farmer2.id)

        # Admin reconciliation + CSV export with formula-injection neutralization
        self.client.force_authenticate(user=self.admin)
        recon_res = self.client.get('/api/orders/admin/payouts/reconciliation/')
        self.assertEqual(recon_res.status_code, 200)
        self.assertEqual(recon_res.data['ledger_online_net'], '400.00')
        self.assertEqual(recon_res.data['verified_orders_net'], '400.00')
        self.assertTrue(recon_res.data['in_sync'])

        csv_res = self.client.get('/api/orders/admin/payouts/export/')
        self.assertEqual(csv_res.status_code, 200)
        csv_text = csv_res.content.decode('utf-8')
        self.assertIn("'=FormulaOnion", csv_text)
        self.assertNotIn(",=FormulaOnion", csv_text)

    def test_backfill_command_dry_run_and_idempotency(self):
        # Create legacy delivered online & COD items directly bypassing service hooks
        _, item_online, _ = self._create_online_order_item(
            self.farmer1, self.product1, quantity=2, price=Decimal('100.00'), item_status='delivered'
        )
        order_cod, item_cod = self._create_cod_order_item(self.farmer2, self.product2, quantity=1, price=Decimal('200.00'))
        item_cod.cod_collected = True
        item_cod.cod_collected_at = timezone.now()
        item_cod.save()

        self.assertEqual(FarmerSettlementEntry.objects.count(), 0)
        dry = PayoutService.backfill_historical_ledger(dry_run=True)
        self.assertEqual(dry['online_candidates'], 1)
        self.assertEqual(dry['cod_candidates'], 1)
        self.assertEqual(FarmerSettlementEntry.objects.count(), 0)

        call_command('backfill_settlement_ledger')
        self.assertEqual(FarmerSettlementEntry.objects.count(), 2)

        # Re-running must be a no-op
        second = PayoutService.backfill_historical_ledger(dry_run=False)
        self.assertEqual(second['online_created'], 0)
        self.assertEqual(second['cod_created'], 0)
        self.assertEqual(FarmerSettlementEntry.objects.count(), 2)
