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
import {
  analyticsService,
  type FarmerAnalyticsData,
  type FarmerDemandSignals,
} from '@/features/farmer';
import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { cn, extractApiErrorMessage, formatCurrencyINR, formatDate, parseNumericValue } from '@/lib/utils';
import type { OrderStatus } from '@/types';
import { AnalyticsKpiGrid } from '../components/AnalyticsKpiGrid';
import { AnalyticsTopProductsTable } from '../components/AnalyticsTopProductsTable';

interface AnalyticsFetchState {
  settledKey: string;
  data: FarmerAnalyticsData | null;
  demandSignals: FarmerDemandSignals | null;
  error: string | null;
}

const DATE_RANGE_TABS: ReadonlyArray<{ id: AnalyticsDateRange; labelKey: string }> = [
  { id: '30d', labelKey: 'farmerAnalytics.range30d' },
  { id: '90d', labelKey: 'farmerAnalytics.range90d' },
  { id: '6m', labelKey: 'farmerAnalytics.range6m' },
];

export const Analytics: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('farmerAnalytics.seoTitle'),
    description: t('farmerAnalytics.seoDesc'),
  });

  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const { user } = useAuth();
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>('6m');
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchState, setFetchState] = useState<AnalyticsFetchState>({
    settledKey: '',
    data: null,
    demandSignals: null,
    error: null,
  });

  const farmerId = user?.user_type === 'farmer' ? user.id : null;
  const requestKey = farmerId ? `${farmerId}|${reloadTick}` : 'restricted';
  const loading = Boolean(farmerId) && fetchState.settledKey !== requestKey;

  useEffect(() => {
    if (!farmerId) return;
    let cancelled = false;

    Promise.all([
      analyticsService.getFarmerAnalytics(),
      analyticsService.getFarmerDemandSignals().catch(() => null),
    ])
      .then(([res, demandRes]) => {
        if (cancelled) return;
        setFetchState({
          settledKey: requestKey,
          data: res,
          demandSignals: demandRes,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          demandSignals: prev.demandSignals,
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
            title={t('farmerAnalytics.restrictedTitle')}
            description={t('farmerAnalytics.restrictedDesc')}
            action={{
              label: t('farmerAnalytics.goToDashboard'),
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
            title={t('farmerAnalytics.loadErrorTitle')}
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
        title={t('farmerAnalytics.title')}
        badge={<Badge variant="brand">{t('farmerAnalytics.badge')}</Badge>}
        description={t('farmerAnalytics.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full min-[600px]:w-auto min-[600px]:justify-end">
            <div
              role="tablist"
              aria-label={t('farmerAnalytics.dateRangeAria')}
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
                    {t(tab.labelKey)}
                  </button>
                );
              })}
            </div>

            <Link
              to="/dashboard/products"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="layers" size="sm" />
              <span>{t('inventory.title')}</span>
            </Link>

            <Link
              to="/dashboard/products/new"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="plus-circle" size="sm" />
              <span>{t('inventory.addProduceBtn')}</span>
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
          title={t('farmerAnalytics.revenueTrendTitle')}
          description={t('farmerAnalytics.revenueTrendDesc')}
          loading={loading}
          isEmpty={filteredRevenueTrend.length === 0}
          emptyMessage={t('farmerAnalytics.revenueTrendEmpty')}
          headerAction={
            <div className="min-[600px]:text-right">
              <span className="type-caption text-on-surface-variant block">{t('farmerAnalytics.periodRevenue')}</span>
              <span className="type-title font-medium text-on-surface tabular-nums">
                {formatCurrencyINR(periodRevenueTotal, { locale })}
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
                content={<ChartTooltip valueFormatter={(v) => formatCurrencyINR(v, { locale })} />}
                cursor={CHART_LINE_CURSOR}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name={t('farmerDashboard.kpiRevenue')}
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
          title={t('farmerAnalytics.produceClassTitle')}
          description={t('farmerAnalytics.produceClassDesc')}
          loading={loading}
          isEmpty={categoryDistribution.length === 0}
          emptyMessage={t('farmerAnalytics.produceClassEmpty')}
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
                <Tooltip content={<ChartTooltip suffix={t('farmerAnalytics.seriesItemsSuffix')} />} />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="type-headline font-medium text-on-surface tabular-nums">
                {totalCategorizedItems}
              </span>
              <span className="type-overline text-on-surface-variant">{t('farmerAnalytics.totalItems')}</span>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* 4. Charts Row 2: Order Volume & Top Produce Views */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-6">
        <ChartCard
          icon="bag"
          title={t('farmerAnalytics.orderVolumeTitle')}
          description={t('farmerAnalytics.orderVolumeDesc')}
          loading={loading}
          isEmpty={filteredOrdersTrend.length === 0}
          emptyMessage={t('farmerAnalytics.orderVolumeEmpty')}
          heightClassName="h-64"
          headerAction={
            <div className="min-[600px]:text-right">
              <span className="type-caption text-on-surface-variant block">{t('farmerAnalytics.periodOrders')}</span>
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
                content={<ChartTooltip suffix={t('farmerAnalytics.seriesOrdersSuffix')} />}
                cursor={CHART_LINE_CURSOR}
              />
              <Line
                type="monotone"
                dataKey="orders"
                name={t('farmerDashboard.statOrders')}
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
          title={t('farmerAnalytics.topViewsTitle')}
          description={t('farmerAnalytics.topViewsDesc')}
          loading={loading}
          isEmpty={topProducts.length === 0}
          emptyMessage={t('farmerAnalytics.topViewsEmpty')}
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
                content={<ChartTooltip suffix={t('farmerAnalytics.seriesViewsSuffix')} />}
                cursor={CHART_BAR_CURSOR}
              />
              <Bar
                dataKey="views"
                name={t('farmerAnalytics.seriesViews')}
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

      {/* 5b. Local Demand & Waitlist Signals (P7-FCT-01) */}
      {fetchState.demandSignals && (
        <section className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden">
          <div className="px-4 min-[600px]:px-6 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="type-subtitle text-on-surface">{t('demandSignals.title')}</h3>
                <Badge variant="info" size="sm">
                  {t('demandSignals.badge30d')}
                </Badge>
              </div>
              <p className="type-caption text-on-surface-variant mt-0.5">
                {fetchState.demandSignals.methodology_note}
              </p>
            </div>
            <Link
              to="/dashboard/products"
              className="focus-ring rounded-[var(--radius-xs)] type-caption font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>{t('demandSignals.restockLink')}</span>
              <AppIcon name="arrow-up-right" size="sm" />
            </Link>
          </div>

          <div className="p-4 min-[600px]:p-6 space-y-5">
            <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-3">
              <div className="rounded-[var(--radius-md)] bg-surface-container-low p-3 border border-outline-variant">
                <p className="type-caption text-on-surface-variant">{t('demandSignals.unitsOrdered30d')}</p>
                <p className="type-title-small font-bold text-on-surface tabular-nums mt-0.5">
                  {fetchState.demandSignals.summary.units_ordered_30d}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-surface-container-low p-3 border border-outline-variant">
                <p className="type-caption text-on-surface-variant">{t('demandSignals.activeWaitlistBuyers')}</p>
                <p className="type-title-small font-bold text-on-surface tabular-nums mt-0.5">
                  {fetchState.demandSignals.summary.active_waitlist_buyers}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-surface-container-low p-3 border border-outline-variant">
                <p className="type-caption text-on-surface-variant">{t('demandSignals.waitlistRequestedQty')}</p>
                <p className="type-title-small font-bold text-on-surface tabular-nums mt-0.5">
                  {fetchState.demandSignals.summary.active_waitlist_quantity}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-surface-container-low p-3 border border-outline-variant">
                <p className="type-caption text-on-surface-variant">{t('demandSignals.lowStockAlerts')}</p>
                <p className="type-title-small font-bold text-warning tabular-nums mt-0.5">
                  {fetchState.demandSignals.summary.low_stock_with_demand_count}
                </p>
              </div>
            </div>

            {fetchState.demandSignals.restock_suggestions.length === 0 &&
            fetchState.demandSignals.waitlist_queues.length === 0 ? (
              <p className="type-body text-on-surface-variant">
                {t('demandSignals.insufficientData')}
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {fetchState.demandSignals.restock_suggestions.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="type-label text-on-surface">{t('demandSignals.restockPriorities')}</h4>
                    <div className="divide-y divide-outline-variant rounded-[var(--radius-md)] border border-outline-variant">
                      {fetchState.demandSignals.restock_suggestions.slice(0, 6).map((row) => {
                        const unitLabel = getUnitLabel(t, row.unit);
                        const priorityLabel =
                          row.priority === 'high'
                            ? t('demandSignals.priorityHigh')
                            : row.priority === 'medium'
                            ? t('demandSignals.priorityMedium')
                            : t('demandSignals.priorityLow');
                        return (
                          <div key={row.product_id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                            <div className="min-w-0">
                              <p className="type-label text-on-surface truncate">{row.product_name}</p>
                              <p className="type-caption text-on-surface-variant tabular-nums">
                                {t('demandSignals.stockOrdersLine', {
                                  stock: row.current_stock,
                                  unit: unitLabel,
                                  ordered: row.units_ordered_30d,
                                })}
                                {row.waitlist_buyers > 0
                                  ? t('demandSignals.waitlistedSuffix', {
                                      count: row.waitlist_buyers,
                                    })
                                  : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge
                                variant={row.priority === 'high' ? 'danger' : row.priority === 'medium' ? 'warning' : 'neutral'}
                                size="sm"
                              >
                                {row.suggested_restock_units > 0
                                  ? t('demandSignals.suggestedBadge', {
                                      qty: row.suggested_restock_units,
                                      unit: unitLabel,
                                    })
                                  : priorityLabel}
                              </Badge>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {fetchState.demandSignals.waitlist_queues.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="type-label text-on-surface">{t('demandSignals.activeHarvestWaitlists')}</h4>
                    <div className="divide-y divide-outline-variant rounded-[var(--radius-md)] border border-outline-variant">
                      {fetchState.demandSignals.waitlist_queues.slice(0, 6).map((q) => {
                        const unitLabel = getUnitLabel(t, q.unit);
                        return (
                          <div key={q.crop_growth_id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                            <div className="min-w-0">
                              <p className="type-label text-on-surface truncate">{q.product_name}</p>
                              <p className="type-caption text-on-surface-variant tabular-nums">
                                {t('demandSignals.waitingBuyersLine', {
                                  count: q.waiting_buyers,
                                  qty: q.requested_quantity,
                                  unit: unitLabel,
                                })}
                              </p>
                            </div>
                            <Badge variant={q.capacity_shortfall > 0 ? 'warning' : 'success'} size="sm">
                              {q.capacity_shortfall > 0
                                ? t('demandSignals.gapBadge', {
                                    qty: q.capacity_shortfall,
                                    unit: unitLabel,
                                  })
                                : t('demandSignals.capacityCovered')}
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 6. Recent Orders Feed */}
      {(data?.recent_orders?.length ?? 0) > 0 && (
        <section className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden">
          <div className="px-4 min-[600px]:px-6 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="type-subtitle text-on-surface">{t('farmerAnalytics.recentOrdersTitle')}</h3>
              <p className="type-caption text-on-surface-variant mt-0.5">
                {t('farmerAnalytics.recentOrdersSub')}
              </p>
            </div>
            <Link
              to="/farmer/orders"
              className="focus-ring rounded-[var(--radius-xs)] type-caption font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>{t('farmerAnalytics.viewOrderPipeline')}</span>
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
                    {t('orders.placedOnDate', {
                      date: formatDate(order.created_at, undefined, locale),
                    })}
                  </p>
                </div>

                <div className="flex items-center justify-between min-[600px]:justify-end gap-4">
                  <OrderStatusBadge status={order.status as OrderStatus} />
                  <span className="type-label font-medium text-on-surface min-w-[6rem] text-right tabular-nums">
                    {formatCurrencyINR(parseNumericValue(order.total_amount), { locale })}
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
