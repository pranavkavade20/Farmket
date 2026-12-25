import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import hi from '@/i18n/locales/hi.json';
import mr from '@/i18n/locales/mr.json';
import {
  I18nProvider,
  ensureLocaleLoaded,
  setActiveLocale,
  translateKey,
  useI18n,
} from '@/i18n/I18nContext';
import { formatDaysUntilHarvest } from '@/features/admin/utils/adminAnalyticsHelpers';
import { AdminAnalyticsNav } from '@/features/admin/components/AdminAnalyticsNav';
import AdminDashboard from '@/features/admin/pages/AdminDashboard';
import MarketplaceAnalytics from '@/features/admin/pages/MarketplaceAnalytics';
import CropAnalytics from '@/features/admin/pages/CropAnalytics';
import RevenueAnalytics from '@/features/admin/pages/RevenueAnalytics';
import UserAnalytics from '@/features/admin/pages/UserAnalytics';
import AdminGovernance from '@/features/admin/pages/AdminGovernance';
import AdminModeration from '@/features/admin/pages/AdminModeration';
import { MandiBenchmarksTab } from '@/features/admin/components/MandiBenchmarksTab';

let mockUser = {
  id: 1,
  username: 'qa_admin',
  email: 'admin@farmket.test',
  first_name: 'Platform',
  last_name: 'Admin',
  full_name: 'Platform Admin',
  user_type: 'admin' as 'admin' | 'farmer' | 'buyer',
  is_verified: true,
  preferred_language: 'en' as 'en' | 'hi' | 'mr',
};

const mockGetExecutiveOverview = vi.fn();
const mockGetInsights = vi.fn();
const mockGetMarketplaceAnalytics = vi.fn();
const mockGetDemandOverview = vi.fn();
const mockGetCropAnalytics = vi.fn();
const mockGetUserAnalytics = vi.fn();

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockUser, updateUser: vi.fn(), logout: vi.fn() }),
  authService: { updateProfile: vi.fn(async () => mockUser) },
}));

vi.mock('recharts', () => {
  const Box = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return {
    ResponsiveContainer: Box,
    AreaChart: Box,
    BarChart: Box,
    PieChart: Box,
    Area: () => null,
    Bar: () => null,
    Pie: Box,
    Cell: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    Legend: () => null,
  };
});

vi.mock('@/features/admin/services/adminAnalyticsService', () => ({
  adminAnalyticsService: {
    getExecutiveOverview: (...args: unknown[]) => mockGetExecutiveOverview(...args),
    getInsights: (...args: unknown[]) => mockGetInsights(...args),
    generateInsights: vi.fn(async () => ({ generated_date: '2026-12-20', count: 1, results: [] })),
    getMarketplaceAnalytics: (...args: unknown[]) => mockGetMarketplaceAnalytics(...args),
    getDemandOverview: (...args: unknown[]) => mockGetDemandOverview(...args),
    getCropAnalytics: (...args: unknown[]) => mockGetCropAnalytics(...args),
    getUserAnalytics: (...args: unknown[]) => mockGetUserAnalytics(...args),
    exportReport: vi.fn(async () => undefined),
  },
}));

vi.mock('@/features/admin/services/adminGovernanceService', () => ({
  adminGovernanceService: {
    getVerificationQueue: vi.fn(async () => ({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 12,
          user: {
            id: 42,
            username: 'sahyadri',
            email: 'sahyadri@farmket.test',
            first_name: 'Rahul',
            last_name: 'Patil',
            full_name: 'Rahul Patil',
            user_type: 'farmer',
            is_verified: true,
          },
          farm_name: 'Sahyadri Agro',
          farm_size: 8,
          location: 'Nashik',
          organic_certified: true,
          verification_status: 'pending',
          verification_notes: 'Awaiting APMC certificate',
        },
      ],
    })),
    getUsers: vi.fn(async () => ({ count: 0, next: null, previous: null, results: [] })),
    getAuditLogs: vi.fn(async () => ({ count: 0, next: null, previous: null, results: [] })),
    verifyFarmer: vi.fn(),
    rejectFarmer: vi.fn(),
    suspendUser: vi.fn(),
    reactivateUser: vi.fn(),
  },
}));

vi.mock('@/features/admin/services/adminModerationService', () => ({
  adminModerationService: {
    getCategories: vi.fn(async () => ({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 1,
          name: 'Fresh Mangoes',
          slug: 'fresh-mangoes',
          description: 'Konkan seasonal mangoes',
          image: null,
          is_active: true,
          product_count: 5,
        },
      ],
    })),
    getModerationPosts: vi.fn(async () => ({ count: 0, next: null, previous: null, results: [] })),
    getModerationComments: vi.fn(async () => ({ count: 0, next: null, previous: null, results: [] })),
    getModerationReviews: vi.fn(async () => ({ count: 0, next: null, previous: null, results: [] })),
    listMandiBenchmarks: vi.fn(async () => [
      {
        id: 10,
        commodity_name: 'Red Tomato',
        market_name: 'Pune APMC',
        state: 'Maharashtra',
        unit: 'kg',
        min_price: '30.00',
        modal_price: '40.00',
        max_price: '48.00',
        reference_date: '2026-04-12',
        source_label: 'Reference Local Benchmark',
        is_active: true,
      },
    ]),
    createMandiBenchmark: vi.fn(),
    importMandiCsv: vi.fn(async () => ({ imported: 1, updated: 0, errors: [] })),
  },
}));

const LocaleSwitchBtn: React.FC<{ target: 'en' | 'hi' | 'mr' }> = ({ target }) => {
  const { setLocale } = useI18n();
  return (
    <button type="button" onClick={() => void setLocale(target, { syncServer: false })}>
      Switch-{target}
    </button>
  );
};

const sampleExecutive = {
  kpis: {
    total_farmers: 120,
    total_buyers: 480,
    total_products: 320,
    total_orders: 950,
    total_revenue: 125000,
    collected_revenue: 125000,
    gross_order_value: 140000,
    refunded_amount: 15000,
    new_farmers_month: 12,
    new_buyers_month: 34,
    new_products_month: 18,
    active_users: 210,
  },
  revenue_trend: [{ date: '2026-12-19', revenue: 12500 }, { date: '2026-12-20', revenue: 18000 }],
  user_trend: [{ date: '2026-12-20', farmers: 120, buyers: 480 }],
  snapshot_summary: { count: 5, latest_date: '2026-12-20', recent_snapshots: [] },
};

describe('Stage 6 Admin Web Localization (P7-LOC-01 / FR-039)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    setActiveLocale('en');
    mockUser = { ...mockUser, preferred_language: 'en' };
    mockGetExecutiveOverview.mockResolvedValue(sampleExecutive);
    mockGetInsights.mockResolvedValue({
      count: 1,
      snapshots: [],
      results: [
        {
          id: 99,
          insight_type: 'operations',
          title: '3 Uncollected COD Orders',
          message: 'Follow up with farmers on overdue cash settlements.',
          is_actionable: true,
          insight_key: 'operations_uncollected_cod',
          snapshot_date: '2026-12-20',
          metadata: {},
          created_at: '2026-12-20T06:00:00Z',
          updated_at: '2026-12-20T06:00:00Z',
        },
      ],
    });
    mockGetMarketplaceAnalytics.mockResolvedValue({
      total_orders: 10,
      delivered_orders: 6,
      pending_orders: 2,
      order_status: [
        { status: 'delivered', count: 6 },
        { status: 'cancelled', count: 2 },
        { status: 'pending', count: 2 },
      ],
      top_categories: [{ name: 'Vegetables', value: 14 }],
    });
    mockGetDemandOverview.mockResolvedValue({
      window_days: 30,
      sufficient_data: true,
      summary: { categories_count: 1, tight_supply_categories: 1, active_waitlist_buyers: 4, orders_30d: 10 },
      categories: [
        {
          category_id: 1,
          category_name: 'Organic Tomatoes',
          orders_30d: 10,
          units_ordered_30d: 50,
          active_listings: 2,
          total_available_stock: 8,
          low_stock_listings: 1,
          waitlist_buyers: 4,
          waitlist_quantity: 20,
          supply_gap_indicator: 'tight',
        },
      ],
      top_waitlisted_crops: [],
      methodology_note: 'Calculated from verified 30-day order items.',
    });
    mockGetCropAnalytics.mockResolvedValue({
      total_tracked_crops: 15,
      top_crops: [{ name: 'Alphonso Mango', count: 6 }],
      upcoming_harvests: [
        {
          id: 5,
          product: 'Ratnagiri Alphonso',
          farmer: 'Ramesh Patil',
          stage: 'NEAR_HARVEST',
          expected_date: '2026-12-26',
          expected_quantity: 500,
          organic: true,
        },
      ],
    });
    mockGetUserAnalytics.mockResolvedValue({
      total_farmers: 120,
      total_buyers: 480,
      active_users: 210,
      new_farmers_month: 12,
      new_buyers_month: 34,
      user_growth: [{ month: 'Dec 2026', farmer: 12, buyer: 34 }],
    });
  });

  it('localizes formatDaysUntilHarvest and AdminAnalyticsNav across hi/mr with Latin digits', async () => {
    await Promise.all([ensureLocaleLoaded('hi'), ensureLocaleLoaded('mr')]);
    const hiT = (key: string, varsOrFallback?: Record<string, string | number> | string, fb?: string) =>
      translateKey('hi', key, varsOrFallback, fb);
    const refMs = new Date('2026-12-20T00:00:00Z').getTime();

    expect(formatDaysUntilHarvest('2026-12-20T00:00:00Z', refMs, hiT, 'hi')).toBe(hi.adminCrops.dueToday);
    const in5 = formatDaysUntilHarvest('2026-12-25T00:00:00Z', refMs, hiT, 'hi');
    expect(in5).toBe(hi.adminCrops.inDays.replace('{days}', '5'));
    expect(in5).not.toMatch(/[०-९]/);

    mockUser = { ...mockUser, preferred_language: 'mr' };
    render(
      <MemoryRouter>
        <I18nProvider>
          <AdminAnalyticsNav />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('navigation', { name: mr.adminNav.modulesAria })).toBeInTheDocument();
    expect(screen.getByText(mr.adminNav.cropIntelligence)).toBeInTheDocument();
  });

  it('switches AdminDashboard live without refetching APIs, keeps INR Latin digits & backend insight text', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <I18nProvider>
          <LocaleSwitchBtn target="hi" />
          <AdminDashboard />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('3 Uncollected COD Orders')).toBeInTheDocument();
    const execCalls = mockGetExecutiveOverview.mock.calls.length;
    const insightCalls = mockGetInsights.mock.calls.length;

    await user.click(screen.getByRole('button', { name: 'Switch-hi' }));

    await waitFor(() => {
      expect(screen.getByText(hi.adminDashboard.title)).toBeInTheDocument();
    });
    expect(screen.getByText(hi.adminDashboard.kpiCollectedRevenue)).toBeInTheDocument();
    expect(screen.getByText('3 Uncollected COD Orders')).toBeInTheDocument();
    expect(screen.getByText(/₹\s*1,25,000/)).toBeInTheDocument();
    expect(mockGetExecutiveOverview.mock.calls.length).toBe(execCalls);
    expect(mockGetInsights.mock.calls.length).toBe(insightCalls);
  });

  it('localizes MarketplaceAnalytics, CropAnalytics, RevenueAnalytics, and UserAnalytics in Marathi/Hindi', async () => {
    mockUser = { ...mockUser, preferred_language: 'mr' };
    const market = render(
      <MemoryRouter>
        <I18nProvider>
          <MarketplaceAnalytics />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText(mr.adminMarketplace.title)).toBeInTheDocument();
    expect(screen.getByText('Calculated from verified 30-day order items.')).toBeInTheDocument();
    expect(screen.getByText('Organic Tomatoes')).toBeInTheDocument();
    expect(screen.getByText(mr.adminMarketplace.gapTight)).toBeInTheDocument();
    market.unmount();

    const crops = render(
      <MemoryRouter>
        <I18nProvider>
          <CropAnalytics />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText(mr.adminCrops.title)).toBeInTheDocument();
    expect(screen.getAllByText('Ratnagiri Alphonso').length).toBeGreaterThan(0);
    crops.unmount();

    mockUser = { ...mockUser, preferred_language: 'hi' };
    const rev = render(
      <MemoryRouter>
        <I18nProvider>
          <RevenueAnalytics />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText(hi.adminRevenue.title)).toBeInTheDocument();
    expect(screen.getAllByText(/₹\s*1,25,000/).length).toBeGreaterThan(0);
    rev.unmount();

    render(
      <MemoryRouter>
        <I18nProvider>
          <UserAnalytics />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText(hi.adminUsers.title)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: hi.adminUsers.modeStacked })).toBeInTheDocument();
  });

  it('localizes AdminGovernance, AdminModeration, and MandiBenchmarksTab in Hindi while keeping UGC verbatim', async () => {
    mockUser = { ...mockUser, preferred_language: 'hi' };
    const gov = render(
      <MemoryRouter>
        <I18nProvider>
          <AdminGovernance />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText(hi.adminGovernance.title)).toBeInTheDocument();
    expect(screen.getAllByText('Sahyadri Agro').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Awaiting APMC certificate').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: hi.adminGovernance.btnReject })[0]);
    fireEvent.click(await screen.findByRole('button', { name: hi.common.confirm }));
    expect(await screen.findByText(hi.adminGovernance.reasonMinError)).toBeInTheDocument();
    gov.unmount();

    const mod = render(
      <MemoryRouter>
        <I18nProvider>
          <AdminModeration />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText(hi.adminModeration.title)).toBeInTheDocument();
    expect(screen.getAllByText('Fresh Mangoes').length).toBeGreaterThan(0);
    mod.unmount();

    render(
      <I18nProvider>
        <MandiBenchmarksTab />
      </I18nProvider>
    );
    expect(await screen.findByText(/Pune APMC/)).toBeInTheDocument();
    expect(screen.getByText(hi.mandiBenchmarks.alertTitle)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hi.mandiBenchmarks.importCsvBtn })).toBeInTheDocument();
  });
});
