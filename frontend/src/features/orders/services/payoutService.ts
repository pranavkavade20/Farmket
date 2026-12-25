import api from '@/lib/api';
import type { PaginatedResponse } from '@/types';

export type PayoutBatchStatus = 'draft' | 'approved' | 'paid' | 'failed' | 'cancelled';
export type PayoutMethod = 'manual_bank' | 'upi_manual' | 'sandbox';
export type SettlementEntryType = 'sale_credit' | 'refund_debit' | 'manual_adjustment';
export type SettlementMode = 'platform_payout' | 'direct_cod';
export type SettlementEntryStatus =
  | 'eligible'
  | 'batched'
  | 'paid'
  | 'reversed'
  | 'direct_settled';

export interface FarmerPayoutSummary {
  farmer_id: number | null;
  commission_rate_default: string;
  eligible_online_balance: string;
  raw_eligible_balance: string;
  adjustment_carryforward: string;
  batched_amount: string;
  paid_out_total: string;
  cod_collected_total: string;
  gross_sales_total: string;
  commission_total: string;
  refund_debit_total: string;
  eligible_entry_count: number;
  active_batch_count: number;
  paid_batch_count: number;
}

export interface FarmerSettlementEntry {
  id: number;
  farmer: number;
  farmer_name: string;
  farmer_username: string;
  order: number;
  order_number: string;
  order_item: number;
  product_name: string;
  refund: number | null;
  entry_type: SettlementEntryType;
  payment_channel: 'online' | 'upi' | 'cod';
  settlement_mode: SettlementMode;
  gross_amount: string;
  commission_rate: string;
  commission_amount: string;
  net_amount: string;
  status: SettlementEntryStatus;
  payout_batch: number | null;
  batch_number: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface FarmerPayoutBatch {
  id: number;
  batch_number: string;
  farmer: number;
  farmer_name: string;
  farmer_username: string;
  farmer_email: string;
  status: PayoutBatchStatus;
  payout_method: PayoutMethod;
  gross_total: string;
  commission_total: string;
  refund_debit_total: string;
  net_payout_amount: string;
  external_reference: string;
  notes: string;
  failure_reason: string;
  created_by: number | null;
  created_by_name: string | null;
  approved_by: number | null;
  approved_by_name: string | null;
  paid_by: number | null;
  paid_by_name: string | null;
  entry_count: number;
  approved_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  entries?: FarmerSettlementEntry[];
}

export interface EligibleFarmerRow {
  farmer_id: number;
  farmer_username: string;
  farmer_name: string;
  farmer_email: string;
  entry_count: number;
  gross_total: string;
  commission_total: string;
  refund_debit_total: string;
  net_payable: string;
  can_create_batch: boolean;
}

export interface PayoutReconciliationSummary {
  commission_rate_default: string;
  verified_orders_net: string;
  transactions_paid_total: string;
  refunds_processed_total: string;
  ledger_online_gross: string;
  ledger_online_refunds: string;
  ledger_online_commission: string;
  ledger_online_net: string;
  ledger_online_eligible: string;
  ledger_online_batched: string;
  ledger_online_paid: string;
  ledger_cod_direct_total: string;
  unbackfilled_online_items: number;
  unbackfilled_cod_items: number;
  verified_vs_ledger_discrepancy: string;
  in_sync: boolean;
}

export interface LedgerQueryParams {
  status?: string;
  entry_type?: string;
  payment_channel?: string;
  settlement_mode?: string;
  farmer?: number;
  batch?: number;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

export const payoutService = {
  getSummary: async (farmerId?: number): Promise<FarmerPayoutSummary> => {
    const res = await api.get<FarmerPayoutSummary>('/orders/payouts/summary/', {
      params: farmerId ? { farmer: farmerId } : undefined,
    });
    return res.data;
  },

  getLedger: async (params?: LedgerQueryParams): Promise<PaginatedResponse<FarmerSettlementEntry>> => {
    const res = await api.get<PaginatedResponse<FarmerSettlementEntry>>('/orders/payouts/ledger/', {
      params,
    });
    return res.data;
  },

  getBatches: async (params?: {
    status?: string;
    farmer?: number;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<FarmerPayoutBatch>> => {
    const res = await api.get<PaginatedResponse<FarmerPayoutBatch>>('/orders/payouts/batches/', {
      params,
    });
    return res.data;
  },

  getBatchDetail: async (batchId: number): Promise<FarmerPayoutBatch> => {
    const res = await api.get<FarmerPayoutBatch>(`/orders/payouts/batches/${batchId}/`);
    return res.data;
  },

  // Admin Web-only endpoints
  getEligibleFarmers: async (): Promise<EligibleFarmerRow[]> => {
    const res = await api.get<{ results: EligibleFarmerRow[] }>('/orders/admin/payouts/eligible-farmers/');
    return res.data.results;
  },

  createBatch: async (payload: {
    farmer_id: number;
    payout_method: PayoutMethod;
    notes?: string;
    entry_ids?: number[];
  }): Promise<FarmerPayoutBatch> => {
    const res = await api.post<FarmerPayoutBatch>('/orders/admin/payouts/batches/', payload);
    return res.data;
  },

  approveBatch: async (batchId: number): Promise<FarmerPayoutBatch> => {
    const res = await api.post<FarmerPayoutBatch>(`/orders/admin/payouts/batches/${batchId}/approve/`);
    return res.data;
  },

  markBatchPaid: async (
    batchId: number,
    payload: { external_reference: string; notes?: string }
  ): Promise<FarmerPayoutBatch> => {
    const res = await api.post<FarmerPayoutBatch>(
      `/orders/admin/payouts/batches/${batchId}/mark-paid/`,
      payload
    );
    return res.data;
  },

  failBatch: async (batchId: number, failure_reason: string): Promise<FarmerPayoutBatch> => {
    const res = await api.post<FarmerPayoutBatch>(`/orders/admin/payouts/batches/${batchId}/fail/`, {
      failure_reason,
    });
    return res.data;
  },

  cancelBatch: async (batchId: number, reason?: string): Promise<FarmerPayoutBatch> => {
    const res = await api.post<FarmerPayoutBatch>(`/orders/admin/payouts/batches/${batchId}/cancel/`, {
      reason: reason || '',
    });
    return res.data;
  },

  getReconciliation: async (): Promise<PayoutReconciliationSummary> => {
    const res = await api.get<PayoutReconciliationSummary>('/orders/admin/payouts/reconciliation/');
    return res.data;
  },

  exportLedgerCsv: async (params?: Omit<LedgerQueryParams, 'page' | 'page_size'>): Promise<void> => {
    const res = await api.get<Blob>('/orders/admin/payouts/export/', {
      params,
      responseType: 'blob',
    });
    const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `farmket-payout-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
