import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from 'framer-motion';
import {
  CHART_AXIS_TICK_STYLE,
  CHART_BAR_CURSOR,
  CHART_GRID_PROPS,
  CHART_LINE_CURSOR,
  CHART_SERIES_COLORS,
  ChartCard,
  ChartSwatch,
  ChartTooltip,
  formatAxisINR,
  getChartSeriesColor,
  sliceTrendByRange,
  truncateChartLabel,
  type AnalyticsDateRange,
} from '@/components/charts';
import {
  AppIcon,
  Badge,
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  PageHeader,
  WorkspacePage,
  WorkspaceState,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { analyticsService, type FarmerAnalyticsData } from '@/features/farmer';
import { useSEO } from '@/hooks';
import { cn, extractApiErrorMessage, formatCurrencyINR, formatDate, parseNumericValue } from '@/lib/utils';
import type { OrderStatus } from '@/types';
import { AnalyticsKpiGrid } from '../components/AnalyticsKpiGrid';
import { AnalyticsTopProductsTable } from '../components/AnalyticsTopProductsTable';

interface AnalyticsFetchState {
  settledKey: string;
  data: FarmerAnalyticsData | null;
  error: string | null;
}

const DATE_RANGE_TABS: ReadonlyArray<{ id: AnalyticsDateRange; label: string }> = [
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
  { id: '6m', label: '6 Months' },
];

export const Analytics: React.FC = () => {
  useSEO({
    title: 'Revenue & Sales Analytics',
    description: 'Track your farm revenue, harvest order flow, produce demand, and customer feedback.',
  });

  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const { user } = useAuth();
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>('6m');
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchState, setFetchState] = useState<AnalyticsFetchState>({
    settledKey: '',
    data: null,
    error: null,
  });

  const farmerId = user?.user_type === 'farmer' ? user.id : null;
  const requestKey = farmerId ? `${farmerId}|${reloadTick}` : 'restricted';
  const loading = Boolean(farmerId) && fetchState.settledKey !== requestKey;

  useEffect(() => {
    if (!farmerId) return;
    let cancelled = false;

    analyticsService
      .getFarmerAnalytics()
      .then((res) => {
        if (cancelled) return;
        setFetchState({ settledKey: requestKey, data: res, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          error: extractApiErrorMessage(error, 'Failed to load farmer analytics.'),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [farmerId, requestKey]);

  if (user?.user_type !== 'farmer') {
    return (
      <WorkspacePage>
        <WorkspaceState className="text-center">
          <EmptyState
            icon={<AppIcon name="trending-up" size="xl" className="text-on-surface-variant" />}
            title="Farmer Analytics Restricted"
            description="Revenue analytics, crop performance trends, and buyer order volume are exclusively available to registered farmer accounts."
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
            title="Could not load farmer analytics"
            description={fetchState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            retrying={loading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const data = fetchState.data;
  const filteredRevenueTrend = sliceTrendByRange(data?.revenue_trend ?? [], dateRange);
  const filteredOrdersTrend = sliceTrendByRange(data?.orders_trend ?? [], dateRange);
  const categoryDistribution = data?.category_distribution ?? [];
  const topProducts = data?.top_products ?? [];

  const periodRevenueTotal = filteredRevenueTrend.reduce(
    (sum, pt) => sum + (pt.revenue || 0),
    0
  );
  const periodOrdersTotal = filteredOrdersTrend.reduce(
    (sum, pt) => sum + (pt.orders || 0),
    0
  );
  const totalCategorizedItems = categoryDistribution.reduce((sum, item) => sum + item.value, 0);

  return (
    <WorkspacePage>
      {/* 1. Page Header */}
      <PageHeader
        title="Revenue & Performance Analytics"
        badge={<Badge variant="brand">Farmer Analytics</Badge>}
        description="Monitor marketplace income, track seasonal harvest order volume, analyze buyer discovery, and evaluate product demand."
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
              to="/dashboard/products"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="layers" size="sm" />
              <span>My Products</span>
            </Link>

            <Link
              to="/dashboard/products/new"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="plus-circle" size="sm" />
              <span>Add Produce</span>
            </Link>
          </div>
        }
      />

      {/* 2. KPI Bento Grid */}
      <AnalyticsKpiGrid kpis={data?.kpis} isLoading={loading} />

      {/* 3. Charts Row 1: Revenue Trend & Produce Classification */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-6">
        <ChartCard
          className="min-[840px]:col-span-2"
          icon="trending-up"
          title="Revenue Trend"
          description="Earnings generated from delivered marketplace orders."
          loading={loading}
          isEmpty={filteredRevenueTrend.length === 0}
          emptyMessage="No delivered revenue entries recorded in this window."
          headerAction={
            <div className="min-[600px]:text-right">
              <span className="type-caption text-on-surface-variant block">Period Revenue</span>
              <span className="type-title font-medium text-on-surface tabular-nums">
                {formatCurrencyINR(periodRevenueTotal)}
              </span>
            </div>
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={filteredRevenueTrend}
              margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id="farmketRevenueGrad" x1="0" y1="0" x2="0" y2="1">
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
                dataKey="revenue"
                name="Revenue"
                stroke={CHART_SERIES_COLORS[0]}
                strokeWidth={2.5}
                fill="url(#farmketRevenueGrad)"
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

        <ChartCard
          icon="package"
          title="Produce Classification"
          description="Catalog distribution across product categories."
          loading={loading}
          isEmpty={categoryDistribution.length === 0}
          emptyMessage="No categorized produce listed yet."
          heightClassName="h-auto"
          footer={
            <div className="w-full flex flex-wrap gap-2 justify-center">
              {categoryDistribution.map((cat, idx) => (
                <div
                  key={cat.name}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant type-caption"
                >
                  <ChartSwatch index={idx} />
                  <span className="font-medium text-on-surface">{cat.name}</span>
                  <span className="text-on-surface-variant tabular-nums">({cat.value})</span>
                </div>
              ))}
            </div>
          }
        >
          <div className="w-full h-56 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={86}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="none"
                  cornerRadius={6}
                  isAnimationActive={!prefersReducedMotion}
                >
                  {categoryDistribution.map((_, index) => (
                    <Cell key={`cat-cell-${index}`} fill={getChartSeriesColor(index)} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip suffix=" items" />} />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="type-headline font-medium text-on-surface tabular-nums">
                {totalCategorizedItems}
              </span>
              <span className="type-overline text-on-surface-variant">Total Items</span>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* 4. Charts Row 2: Order Volume & Top Produce Views */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-6">
        <ChartCard
          icon="bag"
          title="Order Volume Velocity"
          description="Incoming and completed orders placed over time."
          loading={loading}
          isEmpty={filteredOrdersTrend.length === 0}
          emptyMessage="No order velocity history available for this window."
          heightClassName="h-64"
          headerAction={
            <div className="min-[600px]:text-right">
              <span className="type-caption text-on-surface-variant block">Period Orders</span>
              <span className="type-title font-medium text-on-surface tabular-nums">
                {periodOrdersTotal}
              </span>
            </div>
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={filteredOrdersTrend}
              margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
            >
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis
                dataKey="month"
                tick={CHART_AXIS_TICK_STYLE}
                tickMargin={8}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={36}
                tick={CHART_AXIS_TICK_STYLE}
                tickMargin={8}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ChartTooltip suffix=" orders" />}
                cursor={CHART_LINE_CURSOR}
              />
              <Line
                type="monotone"
                dataKey="orders"
                name="Orders"
                stroke={CHART_SERIES_COLORS[2]}
                strokeWidth={2.5}
                isAnimationActive={!prefersReducedMotion}
                dot={{ r: 4, fill: CHART_SERIES_COLORS[2], strokeWidth: 0 }}
                activeDot={{
                  r: 6,
                  fill: CHART_SERIES_COLORS[2],
                  stroke: 'var(--color-surface)',
                  strokeWidth: 2,
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          icon="eye"
          title="Top Produce by Buyer Views"
          description="Most visited harvest listings in your marketplace catalog."
          loading={loading}
          isEmpty={topProducts.length === 0}
          emptyMessage="No buyer impressions recorded yet."
          heightClassName="h-64"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={topProducts}
              barSize={28}
              margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
            >
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis
                dataKey="name"
                interval={0}
                tick={CHART_AXIS_TICK_STYLE}
                tickMargin={8}
                tickFormatter={(v: string) => truncateChartLabel(v, 9)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={40}
                tick={CHART_AXIS_TICK_STYLE}
                tickMargin={8}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ChartTooltip suffix=" views" />}
                cursor={CHART_BAR_CURSOR}
              />
              <Bar
                dataKey="views"
                name="Views"
                fill={CHART_SERIES_COLORS[1]}
                isAnimationActive={!prefersReducedMotion}
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* 5. Top Products DataTable */}
      <AnalyticsTopProductsTable products={topProducts} isLoading={loading} />

      {/* 6. Recent Orders Feed */}
      {(data?.recent_orders?.length ?? 0) > 0 && (
        <section className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden">
          <div className="px-4 min-[600px]:px-6 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="type-subtitle text-on-surface">Recent Marketplace Orders</h3>
              <p className="type-caption text-on-surface-variant mt-0.5">
                Latest transactions awaiting fulfillment or completed.
              </p>
            </div>
            <Link
              to="/farmer/orders"
              className="focus-ring rounded-[var(--radius-xs)] type-caption font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>View Order Pipeline</span>
              <AppIcon name="arrow-up-right" size="sm" />
            </Link>
          </div>

          <div className="divide-y divide-outline-variant">
            {data!.recent_orders.map((order) => (
              <Link
                key={order.id}
                to={`/farmer/orders/${order.id}`}
                className="group state focus-ring flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between px-4 min-[600px]:px-6 py-4 hover:bg-state-hover transition-colors gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="type-label text-on-surface group-hover:text-primary transition-colors">
                      {order.order_number}
                    </p>
                    <span className="type-caption text-on-surface-variant tabular-nums">
                      #{order.id}
                    </span>
                  </div>
                  <p className="type-caption text-on-surface-variant mt-0.5">
                    Placed on {formatDate(order.created_at)}
                  </p>
                </div>

                <div className="flex items-center justify-between min-[600px]:justify-end gap-4">
                  <OrderStatusBadge status={order.status as OrderStatus} />
                  <span className="type-label font-medium text-on-surface min-w-[6rem] text-right tabular-nums">
                    {formatCurrencyINR(parseNumericValue(order.total_amount))}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </WorkspacePage>
  );
};

export default Analytics;
