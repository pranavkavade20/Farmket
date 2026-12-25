import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nProvider } from '../i18n/I18nContext';
import FarmerPayoutsScreen from '../app/farmer/payouts';

let mockUser: {
  id: number;
  username: string;
  user_type: 'buyer' | 'farmer';
  preferred_language: 'en' | 'hi' | 'mr';
} = {
  id: 88,
  username: 'ramesh_farm',
  user_type: 'farmer',
  preferred_language: 'en',
};

const mockFetchSummary = jest.fn();
const mockFetchLedger = jest.fn();
const mockFetchBatches = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

jest.mock('../context/ThemeContext', () => {
  const { lightPalette } = jest.requireActual('../theme/colors');
  const { radius } = jest.requireActual('../theme/radius');
  const { typography } = jest.requireActual('../theme/typography');
  const { spacing } = jest.requireActual('../theme/spacing');
  const { shadows } = jest.requireActual('../theme/shadows');
  return {
    useTheme: () => ({
      colors: lightPalette,
      radius,
      typography,
      spacing,
      shadows,
      isDark: false,
      mode: 'light',
      setMode: jest.fn(),
    }),
  };
});

jest.mock('../hooks/useSafeTopInset', () => ({
  useSafeTopInset: () => 0,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../api/payouts', () => ({
  fetchFarmerPayoutSummary: (...args: unknown[]) => mockFetchSummary(...args),
  fetchFarmerSettlementLedger: (...args: unknown[]) => mockFetchLedger(...args),
  fetchFarmerPayoutBatches: (...args: unknown[]) => mockFetchBatches(...args),
}));

const renderScreen = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <I18nProvider>
        <FarmerPayoutsScreen />
      </I18nProvider>
    </QueryClientProvider>
  );
};

describe('Mobile FarmerPayoutsScreen (P8-PAY-02 / FR-043)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = { id: 88, username: 'ramesh_farm', user_type: 'farmer', preferred_language: 'en' };
    mockFetchSummary.mockResolvedValue({
      farmer_id: 88,
      commission_rate_default: '0.00',
      eligible_online_balance: '850.00',
      raw_eligible_balance: '850.00',
      adjustment_carryforward: '0.00',
      batched_amount: '0.00',
      paid_out_total: '1200.00',
      cod_collected_total: '450.00',
      gross_sales_total: '2500.00',
      commission_total: '0.00',
      refund_debit_total: '0.00',
      eligible_entry_count: 2,
      active_batch_count: 0,
      paid_batch_count: 1,
    });
    mockFetchLedger.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 11,
          farmer: 88,
          farmer_name: 'Ramesh Patil',
          farmer_username: 'ramesh_farm',
          order: 10,
          order_number: 'ORD-MOB-10',
          order_item: 99,
          product_name: 'Organic Onions',
          refund: null,
          entry_type: 'sale_credit',
          payment_channel: 'upi',
          settlement_mode: 'platform_payout',
          gross_amount: '850.00',
          commission_rate: '0.00',
          commission_amount: '0.00',
          net_amount: '850.00',
          status: 'eligible',
          payout_batch: null,
          batch_number: null,
          metadata: {},
          created_at: '2026-12-20T09:00:00Z',
        },
      ],
    });
    mockFetchBatches.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
  });

  it('renders farmer online balance, COD collected, and ledger row', async () => {
    const { getByText } = await renderScreen();
    await waitFor(() => {
      expect(getByText('ORD-MOB-10')).toBeTruthy();
      expect(getByText('Eligible Online Balance')).toBeTruthy();
      expect(getByText('COD Collected (Direct)')).toBeTruthy();
    });
  });

  it('blocks buyer accounts from accessing farmer payout screen', async () => {
    mockUser = { id: 9, username: 'buyer_one', user_type: 'buyer', preferred_language: 'en' };
    const { getByText } = await renderScreen();
    expect(getByText('Farmer Access Only')).toBeTruthy();
    expect(mockFetchSummary).not.toHaveBeenCalled();
  });
});
