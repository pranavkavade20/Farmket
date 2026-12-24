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
import { useI18n } from '@/i18n/I18nContext';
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

const DATE_RANGE_TABS: ReadonlyArray<{ id: AnalyticsDateRange; labelKey: string }> = [
  { id: '30d', labelKey: 'analytics.range30d' },
  { id: '90d', labelKey: 'analytics.range90d' },
  { id: '6m', labelKey: 'analytics.range6m' },
];

export const BuyerAnalytics: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('analytics.buyerSeoTitle'),
    description: t('analytics.buyerSeoDesc'),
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
          error: extractApiErrorMessage(error, t('analytics.loadErrorFallback')),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [buyerId, requestKey, t]);

  if (user?.user_type !== 'buyer') {
    return (
      <WorkspacePage>
        <WorkspaceState className="text-center">
          <EmptyState
            icon={<AppIcon name="chart-bar" size="xl" className="text-on-surface-variant" />}
            title={t('analytics.restrictedTitle')}
            description={t('analytics.restrictedDesc')}
            action={{
              label: t('analytics.goToDashboard'),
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
            title={t('analytics.loadErrorTitle')}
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
        title={t('analytics.spendOrderTitle')}
        badge={<Badge variant="brand">{t('analytics.buyerBadge')}</Badge>}
        description={t('analytics.buyerDesc')}
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full min-[600px]:w-auto min-[600px]:justify-end">
            <div
              role="tablist"
              aria-label={t('analytics.dateRangeAria')}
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
              to="/dashboard/orders"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="cart" size="sm" />
              <span>{t('analytics.myOrders')}</span>
            </Link>

            <Link
              to="/marketplace"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <AppIcon name="store" size="sm" />
              <span>{t('analytics.exploreMarketplace')}</span>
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
            title={t('analytics.totalDeliveredSpend')}
            value={formatCurrencyINR(data?.kpis.total_spent ?? 0, { locale })}
            icon={<AppIcon name="rupee" size="md" />}
            variant="brand"
            description={t('analytics.completedOrdersDesc')}
            delay={0.02}
          />
          <KPICard
            title={t('analytics.totalOrders')}
            value={formatNumber(data?.kpis.total_orders ?? 0, 0)}
            icon={<AppIcon name="bag" size="md" />}
            variant="info"
            description={t('analytics.viewFullHistory')}
            delay={0.06}
            onClick={() => navigate('/dashboard/orders')}
          />
          <KPICard
            title={t('analytics.activeInProgress')}
            value={formatNumber(data?.kpis.pending_orders ?? 0, 0)}
            icon={<AppIcon name="clock" size="md" />}
            variant="warning"
            description={
              data?.kpis.pending_orders
                ? t('analytics.pendingProcessingDesc')
                : t('analytics.noPendingOrders')
            }
            delay={0.1}
            onClick={() => navigate('/dashboard/orders')}
          />
        </div>
      )}

      <ChartCard
        icon="trending-up"
        title={t('analytics.monthlySpendTrend')}
        description={t('analytics.monthlySpendDesc')}
        loading={loading}
        isEmpty={!hasSpendActivity}
        emptyMessage={t('analytics.emptySpendChart')}
        headerAction={
          <div className="min-[600px]:text-right">
            <span className="type-caption text-on-surface-variant block">
              {t('analytics.periodSpend')}
            </span>
            <span className="type-title font-medium text-on-surface tabular-nums">
              {formatCurrencyINR(periodSpendTotal, { locale })}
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
              content={<ChartTooltip valueFormatter={(v) => formatCurrencyINR(v, { locale })} />}
              cursor={CHART_LINE_CURSOR}
            />
            <Area
              type="monotone"
              dataKey="spent"
              name={t('analytics.spentSeries')}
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
