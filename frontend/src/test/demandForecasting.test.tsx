import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import { Analytics } from '@/features/farmer/pages/Analytics';
import { MarketplaceAnalytics } from '@/features/admin/pages/MarketplaceAnalytics';

const mockGetFarmerAnalytics = vi.fn();
const mockGetFarmerDemandSignals = vi.fn();
const mockGetMarketplaceAnalytics = vi.fn();
const mockGetDemandOverview = vi.fn();

let mockAuthUser: { id: number; user_type: 'farmer' | 'admin' | 'buyer'; username: string } = {
  id: 10,
  user_type: 'farmer',
  username: 'farmer_ramesh',
};

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockAuthUser }),
}));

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

vi.mock('@/features/admin/services/adminAnalyticsService', async () => {
  const actual = await vi.importActual<typeof import('@/features/admin/services/adminAnalyticsService')>(
    '@/features/admin/services/adminAnalyticsService'
  );
  return {
    ...actual,
    adminAnalyticsService: {
      ...actual.adminAnalyticsService,
      getMarketplaceAnalytics: (...args: unknown[]) => mockGetMarketplaceAnalytics(...args),
      getDemandOverview: (...args: unknown[]) => mockGetDemandOverview(...args),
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

describe('P7-FCT-01 Local Demand & Waitlist Forecasting (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders farmer demand & waitlist signal cards inside Farmer Analytics', async () => {
    mockAuthUser = { id: 10, user_type: 'farmer', username: 'farmer_ramesh' };
    mockGetFarmerAnalytics.mockResolvedValue({
      kpis: {
        total_revenue: 4200,
        total_orders: 9,
        pending_orders: 1,
        total_products: 3,
        active_products: 3,
        total_views: 180,
        avg_rating: 4.8,
        total_reviews: 12,
      },
      revenue_trend: [],
      orders_trend: [],
      top_products: [],
      category_distribution: [],
      recent_orders: [],
    });
    mockGetFarmerDemandSignals.mockResolvedValue({
      window_days: 30,
      sufficient_data: true,
      summary: {
        units_ordered_30d: 42,
        orders_30d: 9,
        active_waitlist_buyers: 4,
        active_waitlist_quantity: 18,
        low_stock_with_demand_count: 1,
      },
      waitlist_queues: [
        {
          crop_growth_id: 51,
          product_id: 12,
          product_name: 'Alphonso Mangoes',
          product_slug: 'alphonso-mangoes',
          unit: 'kg',
          stage: 'NEAR_HARVEST',
          expected_harvest_date: '2026-05-01',
          available_quantity: 5,
          waiting_buyers: 4,
          unnotified_buyers: 4,
          requested_quantity: 18,
          capacity_shortfall: 13,
        },
      ],
      restock_suggestions: [
        {
          product_id: 12,
          product_name: 'Alphonso Mangoes',
          product_slug: 'alphonso-mangoes',
          unit: 'kg',
          current_stock: 2,
          low_stock_threshold: 5,
          is_low_stock: true,
          units_ordered_30d: 25,
          orders_30d: 6,
          waitlist_buyers: 4,
          waitlist_quantity: 18,
          suggested_restock_units: 23,
          priority: 'high',
        },
      ],
      category_momentum: [],
      methodology_note: 'Advisory signal based on 30d orders and active waitlists.',
    });

    render(
      <MemoryRouter>
        <Analytics />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Local Demand & Waitlist Signals/i)).toBeInTheDocument();
      expect(screen.getAllByText('Alphonso Mangoes').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/\+23 kg suggested/i)).toBeInTheDocument();
      expect(screen.getByText(/13 kg gap/i)).toBeInTheDocument();
    });
  });

  it('renders admin category supply vs waitlist demand panel in MarketplaceAnalytics', async () => {
    mockAuthUser = { id: 1, user_type: 'admin', username: 'farmket_admin' };
    mockGetMarketplaceAnalytics.mockResolvedValue({
      order_status: [{ status: 'delivered', count: 14 }],
      top_categories: [{ name: 'Fruits', value: 5 }],
      total_orders: 14,
      delivered_orders: 14,
      pending_orders: 0,
      total_revenue: 9000,
    });
    mockGetDemandOverview.mockResolvedValue({
      window_days: 30,
      sufficient_data: true,
      summary: {
        categories_count: 1,
        tight_supply_categories: 1,
        active_waitlist_buyers: 6,
        orders_30d: 14,
      },
      categories: [
        {
          category_id: 2,
          category_name: 'Organic Fruits',
          orders_30d: 14,
          units_ordered_30d: 70,
          active_listings: 4,
          total_available_stock: 15,
          low_stock_listings: 2,
          waitlist_buyers: 6,
          waitlist_quantity: 25,
          supply_gap_indicator: 'tight',
        },
      ],
      top_waitlisted_crops: [],
      methodology_note: 'Aggregated trailing 30-day non-cancelled order demand.',
    });

    render(
      <MemoryRouter>
        <MarketplaceAnalytics />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Category Supply vs\. Waitlist Demand/i)).toBeInTheDocument();
      expect(screen.getByText('Organic Fruits')).toBeInTheDocument();
      expect(screen.getByText('Tight Supply')).toBeInTheDocument();
    });
  });
});
