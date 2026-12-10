import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from 'framer-motion';
import {
  CHART_AXIS_TICK_STYLE,
  CHART_GRID_PROPS,
  CHART_LINE_CURSOR,
  CHART_SERIES_COLORS,
  ChartCard,
  ChartTooltip,
  KPICard,
  formatAxisINR,
  sliceTrendByRange,
  type AnalyticsDateRange,
} from '@/components/charts';
import {
  AppIcon,
  Badge,
  EmptyState,
  ErrorState,
  PageHeader,
  StatCardSkeleton,
  WorkspacePage,
  WorkspaceState,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import {
  analyticsService,
  type BuyerAnalyticsData,
} from '@/features/farmer/services/analyticsService';
import { useSEO } from '@/hooks';
import {
  cn,
  extractApiErrorMessage,
  formatCurrencyINR,
  formatNumber,
} from '@/lib/utils';

interface BuyerAnalyticsFetchState {
  settledKey: string;
  data: BuyerAnalyticsData | null;
  error: string | null;
}

const DATE_RANGE_TABS: ReadonlyArray<{ id: AnalyticsDateRange; label: string }> = [
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
  { id: '6m', label: '6 Months' },
];

export const BuyerAnalytics: React.FC = () => {
  useSEO({
    title: 'Spend Analytics | Farmket',
    description: 'Track your direct-from-farm purchases, active orders, and 6-month spend trends.',
  });

  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const { user } = useAuth();
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>('6m');
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchState, setFetchState] = useState<BuyerAnalyticsFetchState>({
    settledKey: '',
    data: null,
    error: null,
  });

  const buyerId = user?.user_type === 'buyer' ? user.id : null;
  const requestKey = buyerId ? `${buyerId}|${reloadTick}` : 'restricted';
  const loading = Boolean(buyerId) && fetchState.settledKey !== requestKey;

  useEffect(() => {
    if (!buyerId) return;
    let cancelled = false;

    analyticsService
      .getBuyerAnalytics()
      .then((res) => {
        if (cancelled) return;
        setFetchState({ settledKey: requestKey, data: res, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          error: extractApiErrorMessage(error, 'Failed to load buyer spend analytics.'),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [buyerId, requestKey]);

  if (user?.user_type !== 'buyer') {
    return (
      <WorkspacePage>
        <WorkspaceState className="text-center">
          <EmptyState
            icon={<AppIcon name="chart-bar" size="xl" className="text-on-surface-variant" />}
            title="Buyer Analytics Restricted"
            description="Spend analytics and purchase trends are exclusively available to registered buyer accounts."
            action={{
              label: 'Go to Dashboard',
              onClick: () => navigate('/dashboard'),
              variant: 'primary',
            }}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  if (!loading && fetchState.error && !fetchState.data) {
    return (
      <WorkspacePage>
        <WorkspaceState>
          <ErrorState
            title="Could not load spend analytics"
            description={fetchState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            retrying={loading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const data = fetchState.data;
  const filteredSpendTrend = sliceTrendByRange(data?.spend_trend ?? [], dateRange);
  const periodSpendTotal = filteredSpendTrend.reduce(
    (sum, pt) => sum + (pt.spent || 0),
    0
  );
  const hasSpendActivity = filteredSpendTrend.some((pt) => (pt.spent || 0) > 0);

  return (
    <WorkspacePage>
      <PageHeader
        title="Spend & Order Analytics"
        badge={<Badge variant="brand">Buyer Analytics</Badge>}
        description="Monitor your delivered farm-direct spend, active order pipeline, and monthly purchasing trends."
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full min-[600px]:w-auto min-[600px]:justify-end">
            <div
              role="tablist"
              aria-label="Analytics date range"
              className="inline-flex items-center bg-surface-container border border-outline-variant p-0.5 rounded-[var(--radius-chip)] gap-1"
            >
              {DATE_RANGE_TABS.map((tab) => {
                const isSelected = dateRange === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setDateRange(tab.id)}
                    className={cn(
                      'state focus-ring touch-target min-h-[var(--size-chip-h)] px-3 rounded-[var(--radius-sm)] type-caption font-medium transition-colors cursor-pointer whitespace-nowrap',
                      isSelected
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'text-on-surface-variant hover:text-on-surface'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Link
              to="/dashboard/orders"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="cart" size="sm" />
              <span>My Orders</span>
            </Link>

            <Link
              to="/marketplace"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="store" size="sm" />
              <span>Explore Marketplace</span>
            </Link>
          </div>
        }
      />

      {loading ? (
        <div
          className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-[var(--space-4)]"
          aria-busy="true"
        >
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-[var(--space-4)]">
          <KPICard
            title="Total Delivered Spend"
            value={formatCurrencyINR(data?.kpis.total_spent ?? 0)}
            icon={<AppIcon name="rupee" size="md" />}
            variant="brand"
            description="Completed farm-direct orders"
            delay={0.02}
          />
          <KPICard
            title="Total Orders"
            value={formatNumber(data?.kpis.total_orders ?? 0, 0)}
            icon={<AppIcon name="bag" size="md" />}
            variant="info"
            description="View full order history"
            delay={0.06}
            onClick={() => navigate('/dashboard/orders')}
          />
          <KPICard
            title="Active In-Progress"
            value={formatNumber(data?.kpis.pending_orders ?? 0, 0)}
            icon={<AppIcon name="clock" size="md" />}
            variant="warning"
            description={
              data?.kpis.pending_orders
                ? 'Pending & processing orders'
                : 'No pending orders'
            }
            delay={0.1}
            onClick={() => navigate('/dashboard/orders')}
          />
        </div>
      )}

      <ChartCard
        icon="trending-up"
        title="Monthly Spend Trend"
        description="Delivered marketplace spend over your selected time window."
        loading={loading}
        isEmpty={!hasSpendActivity}
        emptyMessage="No delivered order spend recorded in this period yet."
        headerAction={
          <div className="min-[600px]:text-right">
            <span className="type-caption text-on-surface-variant block">
              Period Spend
            </span>
            <span className="type-title font-medium text-on-surface tabular-nums">
              {formatCurrencyINR(periodSpendTotal)}
            </span>
          </div>
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={filteredSpendTrend}
            margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
          >
            <defs>
              <linearGradient id="farmketBuyerSpendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CHART_SERIES_COLORS[0]} stopOpacity={0.35} />
                <stop offset="95%" stopColor={CHART_SERIES_COLORS[0]} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...CHART_GRID_PROPS} />
            <XAxis
              dataKey="month"
              tick={CHART_AXIS_TICK_STYLE}
              tickMargin={8}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              width={48}
              tick={CHART_AXIS_TICK_STYLE}
              tickMargin={8}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatAxisINR}
            />
            <Tooltip
              content={<ChartTooltip valueFormatter={(v) => formatCurrencyINR(v)} />}
              cursor={CHART_LINE_CURSOR}
            />
            <Area
              type="monotone"
              dataKey="spent"
              name="Spent"
              stroke={CHART_SERIES_COLORS[0]}
              strokeWidth={2.5}
              fill="url(#farmketBuyerSpendGrad)"
              isAnimationActive={!prefersReducedMotion}
              activeDot={{
                r: 6,
                fill: CHART_SERIES_COLORS[0],
                stroke: 'var(--color-surface)',
                strokeWidth: 2,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </WorkspacePage>
  );
};

export default BuyerAnalytics;
