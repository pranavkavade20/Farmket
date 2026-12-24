import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import hi from '@/i18n/locales/hi.json';
import mr from '@/i18n/locales/mr.json';
import { I18nProvider, setActiveLocale, translateActive, useI18n } from '@/i18n/I18nContext';
import { getProductSortOptions } from '@/features/products/utils/inventoryHelpers';
import { getCropAttentionItems, getHarvestTiming } from '@/features/crops/utils/cropUtils';
import cropsReducer from '@/features/crops/cropsSlice';
import type { CropGrowth } from '@/types/crops';

const mockGetDashboardStats = vi.fn();
const mockGetFarmerAnalytics = vi.fn();
const mockGetFarmerDemandSignals = vi.fn();
const mockGetOrders = vi.fn();

let mockUser: {
  id: number;
  user_type: 'buyer' | 'farmer' | 'admin';
  username: string;
  first_name?: string;
  full_name?: string;
  preferred_language?: 'en' | 'hi' | 'mr';
} = {
  id: 10,
  user_type: 'farmer',
  username: 'farmer_ramesh',
  first_name: 'Ramesh',
  full_name: 'Ramesh Patil',
  preferred_language: 'en',
};

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockUser, updateUser: vi.fn(), logout: vi.fn() }),
  authService: {
    updateProfile: vi.fn(async () => mockUser),
    getDashboardStats: (...args: unknown[]) => mockGetDashboardStats(...args),
  },
}));

vi.mock('@/features/orders', async () => {
  const actual = await vi.importActual<typeof import('@/features/orders')>('@/features/orders');
  return {
    ...actual,
    orderService: {
      ...actual.orderService,
      getOrders: (...args: unknown[]) => mockGetOrders(...args),
    },
  };
});

vi.mock('@/features/farmer', async () => {
  const actual = await vi.importActual<typeof import('@/features/farmer')>('@/features/farmer');
  return {
    ...actual,
    analyticsService: {
      ...actual.analyticsService,
      getFarmerAnalytics: (...args: unknown[]) => mockGetFarmerAnalytics(...args),
      getFarmerDemandSignals: (...args: unknown[]) => mockGetFarmerDemandSignals(...args),
    },
  };
});

vi.mock('recharts', () => {
  const MockBox = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return {
    ResponsiveContainer: MockBox,
    AreaChart: MockBox,
    BarChart: MockBox,
    LineChart: MockBox,
    PieChart: MockBox,
    Area: () => null,
    Bar: () => null,
    Line: () => null,
    Pie: MockBox,
    Cell: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
  };
});

import FarmerDashboard from '@/features/dashboard/pages/FarmerDashboard';
import { CropCalendar } from '@/features/crops/components/CropCalendar';
import { Analytics } from '@/features/farmer/pages/Analytics';
import { ChartCard } from '@/components/charts/ChartCard';

const LocaleSwitchBtn: React.FC<{ target: 'hi' | 'mr' | 'en' }> = ({ target }) => {
  const { setLocale } = useI18n();
  return (
    <button type="button" onClick={() => void setLocale(target, { syncServer: false })}>
      Switch-{target}
    </button>
  );
};

const sampleCrop: CropGrowth = {
  id: 1,
  product: 11,
  crop_name: 'Alphonso Mangoes',
  farmer: 10,
  farmer_name: 'Ramesh Patil',
  stage: 'GROWING',
  progress: 50,
  sowing_date: '2026-01-10',
  expected_harvest_date: '2026-04-15',
  actual_harvest_date: null,
  expected_quantity: '200',
  available_quantity: '150',
  organic: true,
  notes: 'Drip irrigated',
  created_at: '2026-01-10T00:00:00Z',
  last_updated: '2026-01-10T00:00:00Z',
  followers_count: 0,
  is_followed: false,
  stage_history: [],
  reservations: [],
  product_details: {
    id: 11,
    name: 'Alphonso Mangoes',
    unit: 'kg',
    price: '350.00',
    category: 'Fruits',
    images: [],
  } as never,
};

describe('Stage 4 Farmer Workspace Localization (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    setActiveLocale('en');
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    mockUser = {
      id: 10,
      user_type: 'farmer',
      username: 'farmer_ramesh',
      first_name: 'Ramesh',
      full_name: 'Ramesh Patil',
      preferred_language: 'en',
    };
    mockGetDashboardStats.mockResolvedValue({
      total_orders: 12,
      pending_orders: 3,
      total_products: 8,
      total_revenue: 125000,
    });
    mockGetOrders.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    mockGetFarmerAnalytics.mockResolvedValue({
      kpis: {
        total_revenue: 125000,
        total_orders: 12,
        pending_orders: 3,
        total_products: 8,
        active_products: 6,
        total_views: 420,
        avg_rating: 4.7,
        total_reviews: 18,
      },
      revenue_trend: [{ month: 'Apr', revenue: 125000 }],
      orders_trend: [{ month: 'Apr', orders: 12 }],
      category_distribution: [{ name: 'Fruits', value: 5 }],
      top_products: [
        { name: 'Alphonso Mangoes', price: 350, stock_quantity: 5, views: 210, is_available: true },
      ],
      recent_orders: [],
    });
    mockGetFarmerDemandSignals.mockResolvedValue({
      methodology_note: 'Advisory note',
      summary: {
        units_ordered_30d: 45,
        active_waitlist_buyers: 4,
        active_waitlist_quantity: 60,
        low_stock_with_demand_count: 2,
      },
      restock_suggestions: [
        {
          product_id: 11,
          product_name: 'Alphonso Mangoes',
          current_stock: 5,
          unit: 'kg',
          units_ordered_30d: 40,
          waitlist_buyers: 2,
          suggested_restock_units: 35,
          priority: 'high',
        },
      ],
      waitlist_queues: [
        {
          crop_growth_id: 1,
          product_name: 'Alphonso Mangoes',
          waiting_buyers: 2,
          requested_quantity: 50,
          unit: 'kg',
          capacity_shortfall: 20,
        },
      ],
    });
  });

  it('localizes FarmerDashboard live switching without extra API refetches and keeps INR Latin digits', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <I18nProvider>
          <LocaleSwitchBtn target="hi" />
          <LocaleSwitchBtn target="mr" />
          <FarmerDashboard />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('₹1,25,000')).toBeInTheDocument();
    expect(mockGetDashboardStats).toHaveBeenCalledTimes(1);
    expect(mockGetOrders).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Switch-hi' }));
    await waitFor(() => {
      expect(screen.getByText(hi.farmerDashboard.heroTitle)).toBeInTheDocument();
      expect(screen.getByText(hi.farmerDashboard.qaCropTracking)).toBeInTheDocument();
      expect(screen.getByText('₹1,25,000')).toBeInTheDocument();
    });
    expect(mockGetDashboardStats).toHaveBeenCalledTimes(1);
    expect(mockGetOrders).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Switch-mr' }));
    await waitFor(() => {
      expect(screen.getByText(mr.farmerDashboard.heroTitle)).toBeInTheDocument();
      expect(screen.getByText(mr.farmerDashboard.qaAnalytics)).toBeInTheDocument();
    });
    expect(mockGetDashboardStats).toHaveBeenCalledTimes(1);
  });

  it('localizes CropCalendar agenda & grid toggles in Marathi and keeps helper functions locale-aware', async () => {
    const store = configureStore({ reducer: { crops: cropsReducer } });
    mockUser = { ...mockUser, preferred_language: 'mr' };

    render(
      <Provider store={store}>
        <MemoryRouter>
          <I18nProvider>
            <CropCalendar crops={[sampleCrop]} />
          </I18nProvider>
        </MemoryRouter>
      </Provider>
    );

    expect(screen.getByText(mr.cropPlanning.scheduleOverview)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr.cropPlanning.agendaView })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr.cropPlanning.calendarGrid })).toBeInTheDocument();

    setActiveLocale('hi');
    expect(getProductSortOptions(translateActive)[0].label).toBe(hi.inventory.sortNewest);
    expect(getHarvestTiming(null, 'GROWING', null, new Date(), translateActive, 'hi').label).toBe(
      hi.cropPlanning.dateNotSet
    );
    expect(
      getCropAttentionItems(
        [{ ...sampleCrop, reservations: [{ id: 1, reservation_status: 'PENDING' } as never] }],
        new Date(),
        translateActive,
        'hi'
      )[0].badgeLabel
    ).toContain('1');
  });

  it('localizes Farmer Analytics, Demand Signals, and ChartCard empty state in Hindi', async () => {
    mockUser = { ...mockUser, preferred_language: 'hi' };
    render(
      <MemoryRouter>
        <I18nProvider>
          <Analytics />
          <ChartCard title="Empty" isEmpty>
            <div />
          </ChartCard>
        </I18nProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(hi.farmerAnalytics.title)).toBeInTheDocument();
    expect(screen.getByText(hi.demandSignals.title)).toBeInTheDocument();
    expect(screen.getByText(hi.demandSignals.restockPriorities)).toBeInTheDocument();
    expect(screen.getByText(hi.charts.emptyTitle)).toBeInTheDocument();
    expect(screen.getAllByText('₹1,25,000').length).toBeGreaterThan(0);
  });
});
