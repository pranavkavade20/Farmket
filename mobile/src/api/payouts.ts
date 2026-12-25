import { apiClient } from './client';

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
  status: PayoutBatchStatus;
  payout_method: PayoutMethod;
  gross_total: string;
  commission_total: string;
  refund_debit_total: string;
  net_payout_amount: string;
  external_reference: string;
  notes: string;
  failure_reason: string;
  entry_count: number;
  approved_at: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface PaginatedResult<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export const fetchFarmerPayoutSummary = async (): Promise<FarmerPayoutSummary> => {
  const response = await apiClient.get<FarmerPayoutSummary>('orders/payouts/summary/');
  return response.data;
};

export const fetchFarmerSettlementLedger = async (params?: {
  status?: string;
  settlement_mode?: string;
  entry_type?: string;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResult<FarmerSettlementEntry>> => {
  const response = await apiClient.get<PaginatedResult<FarmerSettlementEntry>>('orders/payouts/ledger/', {
    params: { page_size: 20, ...params },
  });
  return response.data;
};

export const fetchFarmerPayoutBatches = async (params?: {
  status?: string;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResult<FarmerPayoutBatch>> => {
  const response = await apiClient.get<PaginatedResult<FarmerPayoutBatch>>('orders/payouts/batches/', {
    params: { page_size: 20, ...params },
  });
  return response.data;
};
