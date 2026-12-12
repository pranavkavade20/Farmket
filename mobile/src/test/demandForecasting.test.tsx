import React from 'react';
import { render } from '@testing-library/react-native';
import FarmerAnalyticsScreen from '../app/farmer/analytics';

const mockPush = jest.fn();
const mockFetchFarmerAnalytics = jest.fn();
const mockFetchFarmerDemandSignals = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const key = Array.isArray(queryKey) ? queryKey[0] : '';
    if (key === 'farmer-demand-signals') {
      return { data: mockFetchFarmerDemandSignals(), isLoading: false, isError: false };
    }
    return {
      data: mockFetchFarmerAnalytics(),
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    };
  },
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
      mode: 'light',
      setMode: jest.fn(),
      isDark: false,
    }),
  };
});

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 15, username: 'farmer_mob', user_type: 'farmer' } }),
}));

jest.mock('../api/analytics', () => ({
  fetchFarmerAnalytics: () => mockFetchFarmerAnalytics(),
  fetchFarmerDemandSignals: () => mockFetchFarmerDemandSignals(),
}));

describe('P7-FCT-01 Local Demand & Waitlist Signals (Mobile)', () => {
  it('renders demand and waitlist restock advisory cards on Mobile farmer analytics', async () => {
    mockFetchFarmerAnalytics.mockReturnValue({
      kpis: {
        total_revenue: 3500,
        total_orders: 6,
        pending_orders: 1,
        total_products: 2,
        active_products: 2,
        total_views: 110,
        avg_rating: 4.9,
        total_reviews: 7,
      },
      revenue_trend: [],
      orders_trend: [],
      top_products: [],
      category_distribution: [],
      recent_orders: [],
    });

    mockFetchFarmerDemandSignals.mockReturnValue({
      window_days: 30,
      sufficient_data: true,
      summary: {
        units_ordered_30d: 18,
        orders_30d: 5,
        active_waitlist_buyers: 2,
        active_waitlist_quantity: 8,
        low_stock_with_demand_count: 1,
      },
      waitlist_queues: [],
      restock_suggestions: [
        {
          product_id: 21,
          product_name: 'Kesar Mangoes',
          product_slug: 'kesar-mangoes',
          unit: 'kg',
          current_stock: 1,
          low_stock_threshold: 5,
          is_low_stock: true,
          units_ordered_30d: 12,
          waitlist_buyers: 2,
          suggested_restock_units: 11,
          priority: 'high',
        },
      ],
      methodology_note: 'Trailing 30d orders & active waitlists.',
    });

    const { getByText } = await render(<FarmerAnalyticsScreen />);
    expect(getByText('Demand & Waitlist Signals')).toBeTruthy();
    expect(getByText('Kesar Mangoes')).toBeTruthy();
    expect(getByText('+11 kg')).toBeTruthy();
  });
});
