import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import hi from '../i18n/locales/hi.json';
import mr from '../i18n/locales/mr.json';
import { I18nProvider } from '../i18n/I18nContext';
import FarmerDashboardScreen from '../app/(tabs)/farmer-dashboard';
import FarmerProductsScreen from '../app/(tabs)/farmer-products';
import { FarmerCropsView } from '../components/crops/FarmerCropsView';
import FarmerAnalyticsScreen from '../app/farmer/analytics';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();

let mockUser: {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  farm_name: string;
  user_type: 'buyer' | 'farmer';
  preferred_language: 'en' | 'hi' | 'mr';
} = {
  id: 88,
  username: 'green_valley',
  first_name: 'Ramesh',
  last_name: 'Patil',
  full_name: 'Ramesh Patil',
  farm_name: 'Green Valley Farm',
  user_type: 'farmer',
  preferred_language: 'hi',
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }),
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
      isReduceMotionEnabled: true,
    }),
  };
});

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, refreshProfile: jest.fn(async () => undefined) }),
}));

jest.mock('../context/CartContext', () => ({
  useCart: () => ({ itemCount: 0, refreshCart: jest.fn(async () => undefined) }),
}));

jest.mock('../utils/storage', () => ({
  storage: {
    getLocale: jest.fn(async () => 'hi'),
    setLocale: jest.fn(async () => undefined),
  },
}));

jest.mock('../api/auth', () => ({
  updateProfileApi: jest.fn(async () => undefined),
  getDashboardStatsApi: jest.fn(async () => ({
    total_orders: 2,
    pending_orders: 1,
    total_products: 1,
    total_revenue: 125000,
  })),
}));

jest.mock('../components/ui/NotificationsModal', () => ({
  NotificationsModal: () => null,
}));

jest.mock('../components/crops/WeatherAdvisoryCard', () => ({
  WeatherAdvisoryCard: () => null,
}));

jest.mock('../components/farmer/FarmerStorefrontContent', () => ({
  FarmerStorefrontContent: () => null,
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn(async () => undefined) }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const key = Array.isArray(queryKey) ? queryKey[0] : '';
    if (key === 'farmer-dashboard-stats') {
      return {
        data: { total_orders: 2, pending_orders: 1, total_products: 1, total_revenue: 125000 },
        isLoading: false,
        refetch: jest.fn(),
        isRefetching: false,
      };
    }
    if (key === 'farmer-analytics-summary' || key === 'farmer-analytics-full') {
      return {
        data: {
          kpis: {
            total_revenue: 125000,
            total_orders: 4,
            pending_orders: 1,
            active_products: 1,
            total_products: 1,
            total_views: 95,
            avg_rating: 4.8,
            total_reviews: 7,
          },
          revenue_trend: [{ month: 'Apr', revenue: 125000 }],
          orders_trend: [{ month: 'Apr', orders: 4 }],
          category_distribution: [{ name: 'Fruits', value: 1 }],
          top_products: [
            { name: 'Alphonso Mangoes', views: 50, stock_quantity: 20, price: 350, is_available: true },
          ],
          recent_orders: [],
        },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
      };
    }
    if (key === 'farmer-demand-signals') {
      return {
        data: {
          methodology_note: 'Advisory',
          summary: { units_ordered_30d: 25, active_waitlist_buyers: 2 },
          restock_suggestions: [
            {
              product_id: 11,
              product_name: 'Alphonso Mangoes',
              current_stock: 5,
              unit: 'kg',
              units_ordered_30d: 25,
              suggested_restock_units: 20,
              priority: 'high',
            },
          ],
        },
      };
    }
    if (key === 'farmer-products' || key === 'farmer-products-preview') {
      return {
        data: {
          results: [
            {
              id: 1,
              name: 'Organic Tomatoes',
              slug: 'organic-tomatoes',
              price: '45.00',
              unit: 'kg',
              stock_quantity: 4,
              low_stock_threshold: 5,
              is_available: true,
              is_organic: true,
              harvest_lot_code: 'LOT-42',
              images: [],
            },
          ],
        },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
      };
    }
    if (key === 'farmer-crops' || key === 'farmer-crops-preview') {
      return {
        data: {
          results: [
            {
              id: 1,
              crop_name: 'Alphonso Mangoes',
              stage: 'GROWING',
              progress: 50,
              sowing_date: '2026-01-10',
              expected_harvest_date: '2026-04-15',
              available_quantity: '100',
              expected_quantity: '150',
              organic: true,
            },
          ],
        },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
      };
    }
    if (key === 'farmer-crop-planning-summary') {
      return {
        data: {
          summary: {
            active_batches: 1,
            upcoming_7d_batches: 1,
            overdue_batches: 0,
            cutoff_locked_batches: 1,
          },
        },
      };
    }
    return {
      data: [],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
      isRefetching: false,
    };
  },
}));

describe('Stage 4 Farmer Workspace Localization (Mobile)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = { ...mockUser, preferred_language: 'hi' };
  });

  it('localizes FarmerDashboardScreen in Hindi with en-IN INR formatting', async () => {
    const view = await render(
      <I18nProvider>
        <FarmerDashboardScreen />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(view.getByText(hi.farmerDashboard.quickOperations)).toBeTruthy();
      expect(view.getByText(hi.farmerDashboard.liveListings)).toBeTruthy();
      expect(view.getByText('₹1,25,000')).toBeTruthy();
    });
  });

  it('localizes FarmerProductsScreen, FarmerCropsView, and FarmerAnalyticsScreen in Marathi', async () => {
    mockUser = { ...mockUser, preferred_language: 'mr' };

    const prodView = await render(
      <I18nProvider>
        <FarmerProductsScreen />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(prodView.getByText(mr.inventory.mobileTitle)).toBeTruthy();
      expect(prodView.getByText(mr.inventory.quickEditBtn)).toBeTruthy();
    });

    const cropsView = await render(
      <I18nProvider>
        <FarmerCropsView />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(cropsView.getByText(mr.cropPlanning.mobileTitle)).toBeTruthy();
      expect(cropsView.getByText(mr.cropPlanning.healthTitle)).toBeTruthy();
    });

    const analyticsView = await render(
      <I18nProvider>
        <FarmerAnalyticsScreen />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(analyticsView.getByText(mr.farmerAnalytics.mobileTitle)).toBeTruthy();
      expect(analyticsView.getByText(mr.demandSignals.mobileTitle)).toBeTruthy();
      expect(analyticsView.getAllByText('₹1,25,000').length).toBeGreaterThan(0);
    });
  });
});
