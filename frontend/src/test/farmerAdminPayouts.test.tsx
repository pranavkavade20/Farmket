import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import hi from '@/i18n/locales/hi.json';
import mr from '@/i18n/locales/mr.json';
import { I18nProvider, useI18n } from '@/i18n/I18nContext';
import FarmerPayouts from '@/features/farmer/pages/FarmerPayouts';
import AdminPayouts from '@/features/admin/pages/AdminPayouts';

const mockGetSummary = vi.fn();
const mockGetLedger = vi.fn();
const mockGetBatches = vi.fn();
const mockGetBatchDetail = vi.fn();
const mockGetEligibleFarmers = vi.fn();
const mockGetReconciliation = vi.fn();
const mockCreateBatch = vi.fn();
const mockApproveBatch = vi.fn();
const mockMarkBatchPaid = vi.fn();
const mockFailBatch = vi.fn();
const mockCancelBatch = vi.fn();
const mockExportLedgerCsv = vi.fn();

let mockUser: { id: number; user_type: 'buyer' | 'farmer' | 'admin'; username: string; email: string } = {
  id: 10,
  user_type: 'farmer',
  username: 'ramesh_farm',
  email: 'ramesh@farmket.test',
};

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockUser, updateUser: vi.fn(), logout: vi.fn() }),
}));

vi.mock('@/features/orders/services/payoutService', () => ({
  payoutService: {
    getSummary: (...args: unknown[]) => mockGetSummary(...args),
    getLedger: (...args: unknown[]) => mockGetLedger(...args),
    getBatches: (...args: unknown[]) => mockGetBatches(...args),
    getBatchDetail: (...args: unknown[]) => mockGetBatchDetail(...args),
    getEligibleFarmers: (...args: unknown[]) => mockGetEligibleFarmers(...args),
    getReconciliation: (...args: unknown[]) => mockGetReconciliation(...args),
    createBatch: (...args: unknown[]) => mockCreateBatch(...args),
    approveBatch: (...args: unknown[]) => mockApproveBatch(...args),
    markBatchPaid: (...args: unknown[]) => mockMarkBatchPaid(...args),
    failBatch: (...args: unknown[]) => mockFailBatch(...args),
    cancelBatch: (...args: unknown[]) => mockCancelBatch(...args),
    exportLedgerCsv: (...args: unknown[]) => mockExportLedgerCsv(...args),
  },
}));

const LocaleSwitcher = () => {
  const { setLocale } = useI18n();
  return (
    <div>
      <button type="button" onClick={() => setLocale('en')}>EN</button>
      <button type="button" onClick={() => setLocale('hi')}>HI</button>
      <button type="button" onClick={() => setLocale('mr')}>MR</button>
    </div>
  );
};

describe('Farmer & Admin Payouts (P8-PAY-02 / FR-043)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockUser = { id: 10, user_type: 'farmer', username: 'ramesh_farm', email: 'ramesh@farmket.test' };

    mockGetSummary.mockResolvedValue({
      farmer_id: 10,
      commission_rate_default: '0.00',
      eligible_online_balance: '1200.00',
      raw_eligible_balance: '1200.00',
      adjustment_carryforward: '250.00',
      batched_amount: '400.00',
      paid_out_total: '3500.00',
      cod_collected_total: '900.00',
      gross_sales_total: '5350.00',
      commission_total: '0.00',
      refund_debit_total: '-250.00',
      eligible_entry_count: 3,
      active_batch_count: 1,
      paid_batch_count: 2,
    });
    mockGetLedger.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 1,
          farmer: 10,
          farmer_name: 'Ramesh Patil',
          farmer_username: 'ramesh_farm',
          order: 101,
          order_number: 'ORD-101',
          order_item: 501,
          product_name: 'Fresh Tomatoes',
          refund: null,
          entry_type: 'sale_credit',
          payment_channel: 'online',
          settlement_mode: 'platform_payout',
          gross_amount: '1200.00',
          commission_rate: '0.00',
          commission_amount: '0.00',
          net_amount: '1200.00',
          status: 'eligible',
          payout_batch: null,
          batch_number: null,
          metadata: {},
          created_at: '2026-12-20T10:00:00Z',
        },
      ],
    });
    mockGetBatches.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 55,
          batch_number: 'PAY-2026-ABCD1234',
          farmer: 10,
          farmer_name: 'Ramesh Patil',
          farmer_username: 'ramesh_farm',
          farmer_email: 'ramesh@farmket.test',
          status: 'approved',
          payout_method: 'manual_bank',
          gross_total: '400.00',
          commission_total: '0.00',
          refund_debit_total: '0.00',
          net_payout_amount: '400.00',
          external_reference: '',
          notes: '',
          failure_reason: '',
          created_by: 1,
          created_by_name: 'Admin',
          approved_by: 1,
          approved_by_name: 'Admin',
          paid_by: null,
          paid_by_name: null,
          entry_count: 1,
          approved_at: '2026-12-21T10:00:00Z',
          paid_at: null,
          created_at: '2026-12-21T09:00:00Z',
          updated_at: '2026-12-21T10:00:00Z',
        },
      ],
    });
    mockGetReconciliation.mockResolvedValue({
      commission_rate_default: '0.00',
      verified_orders_net: '5100.00',
      transactions_paid_total: '4200.00',
      refunds_processed_total: '250.00',
      ledger_online_gross: '4450.00',
      ledger_online_refunds: '-250.00',
      ledger_online_commission: '0.00',
      ledger_online_net: '4200.00',
      ledger_online_eligible: '1200.00',
      ledger_online_batched: '400.00',
      ledger_online_paid: '2600.00',
      ledger_cod_direct_total: '900.00',
      unbackfilled_online_items: 0,
      unbackfilled_cod_items: 0,
      verified_vs_ledger_discrepancy: '0.00',
      in_sync: true,
    });
    mockGetEligibleFarmers.mockResolvedValue([
      {
        farmer_id: 10,
        farmer_username: 'ramesh_farm',
        farmer_name: 'Ramesh Patil',
        farmer_email: 'ramesh@farmket.test',
        entry_count: 3,
        gross_total: '1200.00',
        commission_total: '0.00',
        refund_debit_total: '0.00',
        net_payable: '1200.00',
        can_create_batch: true,
      },
    ]);
    mockExportLedgerCsv.mockResolvedValue(undefined);
  });

  it('renders FarmerPayouts summary, carryforward alert, and switches across en/hi/mr', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <I18nProvider>
          <LocaleSwitcher />
          <FarmerPayouts />
        </I18nProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('ORD-101')).toBeInTheDocument();
    });
    expect(screen.getByText('Post-payout refund adjustment pending')).toBeInTheDocument();
    expect(screen.getByText('Eligible Online Balance')).toBeInTheDocument();
    expect(screen.getByText('COD Collected (Direct)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'HI' }));
    await waitFor(() => {
      expect(screen.getByText(hi.payouts.pageTitle)).toBeInTheDocument();
      expect(screen.getByText(hi.payouts.kpiEligibleOnline)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'MR' }));
    await waitFor(() => {
      expect(screen.getByText(mr.payouts.pageTitle)).toBeInTheDocument();
      expect(screen.getByText(mr.payouts.kpiCodCollected)).toBeInTheDocument();
    });
  });

  it('blocks non-farmer users from FarmerPayouts', () => {
    mockUser = { id: 99, user_type: 'buyer', username: 'buyer_demo', email: 'buyer@farmket.test' };
    render(
      <MemoryRouter>
        <I18nProvider>
          <FarmerPayouts />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(screen.getByText('Farmer Access Only')).toBeInTheDocument();
    expect(mockGetSummary).not.toHaveBeenCalled();
  });

  it('renders AdminPayouts reconciliation, eligible farmer queue, and CSV export action', async () => {
    mockUser = { id: 1, user_type: 'admin', username: 'admin_demo', email: 'admin@farmket.test' };
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <I18nProvider>
          <AdminPayouts />
        </I18nProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Ledger in sync')).toBeInTheDocument();
      expect(screen.getByText('Ramesh Patil')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Export Ledger CSV' }));
    await waitFor(() => {
      expect(mockExportLedgerCsv).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getByRole('button', { name: 'Payout Batches' }));
    await waitFor(() => {
      expect(screen.getByText('PAY-2026-ABCD1234')).toBeInTheDocument();
    });
  });
});
