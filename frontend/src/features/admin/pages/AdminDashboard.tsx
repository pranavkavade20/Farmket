import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  ChartSwatch,
  ChartTooltip,
  KPICard,
  formatAxisINR,
} from '@/components/charts';
import {
  AppIcon,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  Select,
  WorkspacePage,
  WorkspaceState,
  type AppIconName,
  type BadgeVariant,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { translateActive, useI18n } from '@/i18n/I18nContext';
import { extractApiErrorMessage, formatCurrencyINR, formatDate, formatNumber } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import {
  adminAnalyticsService,
  type AdminExecutiveData,
  type BusinessInsightItem,
} from '../services/adminAnalyticsService';
import { toast } from 'sonner';

const SUITE_MODULES: Array<{
  to: string;
  icon: AppIconName;
  iconTone: string;
  titleKey: string;
  descKey: string;
  ctaKey: string;
}> = [
  {
    to: '/dashboard/admin/users',
    icon: 'users',
    iconTone: 'bg-secondary-container border-outline-variant text-on-secondary-container',
    titleKey: 'adminDashboard.suiteUsersTitle',
    descKey: 'adminDashboard.suiteUsersDesc',
    ctaKey: 'adminDashboard.suiteUsersCta',
  },
  {
    to: '/dashboard/admin/marketplace',
    icon: 'bag',
    iconTone: 'bg-warning-container border-warning/20 text-warning',
    titleKey: 'adminDashboard.suiteMarketTitle',
    descKey: 'adminDashboard.suiteMarketDesc',
    ctaKey: 'adminDashboard.suiteMarketCta',
  },
  {
    to: '/dashboard/admin/crops',
    icon: 'leaf',
    iconTone: 'bg-primary-container border-primary/20 text-on-primary-container',
    titleKey: 'adminDashboard.suiteCropsTitle',
    descKey: 'adminDashboard.suiteCropsDesc',
    ctaKey: 'adminDashboard.suiteCropsCta',
  },
  {
    to: '/dashboard/admin/revenue',
    icon: 'trending-up',
    iconTone: 'bg-surface-container border-outline-variant text-primary',
    titleKey: 'adminDashboard.suiteRevenueTitle',
    descKey: 'adminDashboard.suiteRevenueDesc',
    ctaKey: 'adminDashboard.suiteRevenueCta',
  },
  {
    to: '/dashboard/admin/governance',
    icon: 'shield-check',
    iconTone: 'bg-primary-container border-primary/20 text-on-primary-container',
    titleKey: 'adminDashboard.suiteGovTitle',
    descKey: 'adminDashboard.suiteGovDesc',
    ctaKey: 'adminDashboard.suiteGovCta',
  },
  {
    to: '/dashboard/admin/moderation',
    icon: 'layers',
    iconTone: 'bg-warning-container border-warning/20 text-warning',
    titleKey: 'adminDashboard.suiteModTitle',
    descKey: 'adminDashboard.suiteModDesc',
    ctaKey: 'adminDashboard.suiteModCta',
  },
];

const INSIGHT_TYPE_META: Record<string, { labelKey: string; variant: BadgeVariant }> = {
  revenue: { labelKey: 'adminDashboard.insightTypeRevenue', variant: 'success' },
  operations: { labelKey: 'adminDashboard.insightTypeOperations', variant: 'warning' },
  supply: { labelKey: 'adminDashboard.insightTypeSupply', variant: 'info' },
  demand: { labelKey: 'adminDashboard.insightTypeDemand', variant: 'brand' },
  user: { labelKey: 'adminDashboard.insightTypeUser', variant: 'neutral' },
};

const resolveInsightActionTarget = (insight: BusinessInsightItem): { to: string; labelKey: string } | null => {
  switch (insight.insight_key) {
    case 'operations_failed_refunds':
    case 'operations_uncollected_cod':
      return { to: '/dashboard/admin/orders', labelKey: 'adminDashboard.actionReviewOrders' };
    case 'operations_pending_farmer_verification':
      return { to: '/dashboard/admin/governance', labelKey: 'adminDashboard.actionOpenVerification' };
    case 'supply_out_of_stock_listings':
    case 'demand_top_category_30d':
      return { to: '/dashboard/admin/marketplace', labelKey: 'adminDashboard.actionViewMarketplace' };
    case 'supply_waitlist_demand':
      return { to: '/dashboard/admin/crops', labelKey: 'adminDashboard.actionViewCrops' };
    case 'revenue_velocity_7d':
      return { to: '/dashboard/admin/revenue', labelKey: 'adminDashboard.actionViewRevenue' };
    case 'user_growth_weekly':
      return { to: '/dashboard/admin/users', labelKey: 'adminDashboard.actionViewUsers' };
    default:
      return null;
  }
};

interface ExecutiveFetchState {
  settledKey: string;
  data: AdminExecutiveData | null;
  error: string | null;
}

export const AdminDashboard: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('adminDashboard.seoTitle'),
    description: t('adminDashboard.seoDesc'),
  });

  const prefersReducedMotion = useReducedMotion() ?? false;
  const [reloadTick, setReloadTick] = useState(0);
  const [exportingType, setExportingType] = useState<string | null>(null);
  const [generatingInsights, setGeneratingInsights] = useState(false);
  const [insightTypeFilter, setInsightTypeFilter] = useState('');
  const [insightActionableOnly, setInsightActionableOnly] = useState('');
  const [insightsRefresh, setInsightsRefresh] = useState(0);
  const [insightsList, setInsightsList] = useState<BusinessInsightItem[]>([]);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insightsLoaded, setInsightsLoaded] = useState(false);
  const [fetchState, setFetchState] = useState<ExecutiveFetchState>({
    settledKey: '',
    data: null,
    error: null,
  });

  const requestKey = `executive|${reloadTick}`;
  const loading = fetchState.settledKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    adminAnalyticsService
      .getExecutiveOverview()
      .then((response) => {
        if (cancelled) return;
        setFetchState({ settledKey: requestKey, data: response, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          error: extractApiErrorMessage(error, translateActive('adminDashboard.loadErrorFallback')),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  useEffect(() => {
    let cancelled = false;
    adminAnalyticsService
      .getInsights({
        insight_type: insightTypeFilter || undefined,
        is_actionable: insightActionableOnly || undefined,
      })
      .then((res) => {
        if (cancelled) return;
        setInsightsList(res.results ?? []);
        setInsightsError(null);
        setInsightsLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setInsightsError(extractApiErrorMessage(err, translateActive('adminDashboard.insightsLoadError')));
        setInsightsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [insightActionableOnly, insightTypeFilter, insightsRefresh]);

  const handleGenerateInsights = async () => {
    setGeneratingInsights(true);
    try {
      const res = await adminAnalyticsService.generateInsights();
      toast.success(
        res.count > 0
          ? t('adminDashboard.insightsGenSuccess', { count: res.count })
          : t('adminDashboard.insightsGenEmpty')
      );
      setInsightsRefresh((c) => c + 1);
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, t('adminDashboard.insightsGenError')));
    } finally {
      setGeneratingInsights(false);
    }
  };

  const handleExport = async (type: string) => {
    setExportingType(type);
    try {
      await adminAnalyticsService.exportReport(type);
      toast.success(t('adminDashboard.exportSuccess', { type: type.toUpperCase() }));
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('adminDashboard.exportError', { type })));
    } finally {
      setExportingType(null);
    }
  };

  if (loading && !fetchState.data) {
    return (
      <WorkspacePage>
        <PageSkeleton padded={false} />
      </WorkspacePage>
    );
  }

  if (!loading && fetchState.error && !fetchState.data) {
    return (
      <WorkspacePage>
        <WorkspaceState>
          <ErrorState
            title={t('adminDashboard.loadErrorTitle')}
            description={fetchState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            retrying={loading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const data = fetchState.data!;
  const kpis = data.kpis;

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title={t('adminDashboard.title')}
        badge={<Badge variant="brand">{t('adminDashboard.badge')}</Badge>}
        description={t('adminDashboard.description')}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleExport('users')}
              isLoading={exportingType === 'users'}
              disabled={exportingType !== null}
              leftIcon={<AppIcon name="download" size="sm" />}
            >
              {t('adminDashboard.exportUsers')}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleExport('orders')}
              isLoading={exportingType === 'orders'}
              disabled={exportingType !== null}
              leftIcon={<AppIcon name="download" size="sm" />}
            >
              {t('adminDashboard.exportOrders')}
            </Button>
          </div>
        }
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Executive KPI Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[840px]:grid-cols-3 gap-4">
        <KPICard
          title={t('adminDashboard.kpiCollectedRevenue')}
          value={formatCurrencyINR(kpis.collected_revenue ?? kpis.total_revenue, { locale })}
          icon={<AppIcon name="rupee" size="md" />}
          description={t('adminDashboard.kpiCollectedDesc', {
            gross: formatCurrencyINR(kpis.gross_order_value ?? 0, { locale }),
            refunded: formatCurrencyINR(kpis.refunded_amount ?? 0, { locale }),
          })}
          variant="brand"
          delay={0}
        />
        <KPICard
          title={t('adminDashboard.kpiActiveUsers')}
          value={formatNumber(kpis.active_users, 0)}
          icon={<AppIcon name="chart-bar" size="md" />}
          description={t('adminDashboard.kpiActiveUsersDesc')}
          variant="info"
          delay={0.05}
        />
        <KPICard
          title={t('adminDashboard.kpiTotalFarmers')}
          value={formatNumber(kpis.total_farmers, 0)}
          icon={<AppIcon name="leaf" size="md" />}
          deltaLabel={t('adminDashboard.deltaThisMonth', { count: kpis.new_farmers_month })}
          description={t('adminDashboard.kpiTotalFarmersDesc')}
          variant="emerald"
          delay={0.1}
        />
        <KPICard
          title={t('adminDashboard.kpiTotalBuyers')}
          value={formatNumber(kpis.total_buyers, 0)}
          icon={<AppIcon name="users" size="md" />}
          deltaLabel={t('adminDashboard.deltaThisMonth', { count: kpis.new_buyers_month })}
          description={t('adminDashboard.kpiTotalBuyersDesc')}
          variant="purple"
          delay={0.15}
        />
        <KPICard
          title={t('adminDashboard.kpiLifetimeOrders')}
          value={formatNumber(kpis.total_orders, 0)}
          icon={<AppIcon name="bag" size="md" />}
          description={t('adminDashboard.kpiLifetimeOrdersDesc')}
          variant="warning"
          delay={0.2}
        />
        <KPICard
          title={t('adminDashboard.kpiActiveProduce')}
          value={formatNumber(kpis.total_products, 0)}
          icon={<AppIcon name="package" size="md" />}
          deltaLabel={t('adminDashboard.deltaThisMonth', { count: kpis.new_products_month })}
          description={t('adminDashboard.kpiActiveProduceDesc')}
          variant="brand"
          delay={0.25}
        />
      </div>

      {/* 3. Charts Row: Revenue Velocity & User Acquisition */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-4 min-[600px]:gap-6">
        <ChartCard
          icon="trending-up"
          title={t('adminDashboard.revVelocityTitle')}
          description={t('adminDashboard.revVelocityDesc')}
          loading={loading}
          isEmpty={data.revenue_trend.length === 0}
          emptyMessage={t('adminDashboard.revVelocityEmpty')}
          headerAction={
            <Badge variant="brand" size="sm">
              {t('adminDashboard.snapshot30Days')}
            </Badge>
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data.revenue_trend}
              margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id="adminRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_SERIES_COLORS[0]} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={CHART_SERIES_COLORS[0]} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                minTickGap={24}
                tick={CHART_AXIS_TICK_STYLE}
              />
              <YAxis
                width={48}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={CHART_AXIS_TICK_STYLE}
                tickFormatter={formatAxisINR}
              />
              <Tooltip
                content={<ChartTooltip valueFormatter={(val) => formatCurrencyINR(val, { locale })} />}
                cursor={CHART_LINE_CURSOR}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name={t('adminDashboard.seriesRevenue')}
                stroke={CHART_SERIES_COLORS[0]}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#adminRevenueGrad)"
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
          icon="users"
          title={t('adminDashboard.userAcqTitle')}
          description={t('adminDashboard.userAcqDesc')}
          loading={loading}
          isEmpty={data.user_trend.length === 0}
          emptyMessage={t('adminDashboard.userAcqEmpty')}
          headerAction={
            <div className="flex items-center gap-3 type-caption">
              <span className="inline-flex items-center gap-1.5 font-medium text-on-surface">
                <ChartSwatch color={CHART_SERIES_COLORS[0]} /> {t('adminDashboard.seriesFarmers')}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-on-surface">
                <ChartSwatch color={CHART_SERIES_COLORS[2]} /> {t('adminDashboard.seriesBuyers')}
              </span>
            </div>
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data.user_trend}
              margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id="adminFarmersGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_SERIES_COLORS[0]} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={CHART_SERIES_COLORS[0]} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="adminBuyersGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_SERIES_COLORS[2]} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={CHART_SERIES_COLORS[2]} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                minTickGap={24}
                tick={CHART_AXIS_TICK_STYLE}
              />
              <YAxis
                width={36}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                allowDecimals={false}
                tick={CHART_AXIS_TICK_STYLE}
              />
              <Tooltip
                content={<ChartTooltip suffix={t('adminDashboard.tooltipUsersSuffix')} />}
                cursor={CHART_LINE_CURSOR}
              />
              <Area
                type="monotone"
                dataKey="farmers"
                name={t('adminDashboard.seriesFarmers')}
                stroke={CHART_SERIES_COLORS[0]}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#adminFarmersGrad)"
                isAnimationActive={!prefersReducedMotion}
                activeDot={{
                  r: 5,
                  fill: CHART_SERIES_COLORS[0],
                  stroke: 'var(--color-surface)',
                  strokeWidth: 2,
                }}
              />
              <Area
                type="monotone"
                dataKey="buyers"
                name={t('adminDashboard.seriesBuyers')}
                stroke={CHART_SERIES_COLORS[2]}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#adminBuyersGrad)"
                isAnimationActive={!prefersReducedMotion}
                activeDot={{
                  r: 5,
                  fill: CHART_SERIES_COLORS[2],
                  stroke: 'var(--color-surface)',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* 4. Business Intelligence & Snapshot Insights */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="type-subtitle text-on-surface m-0">{t('adminDashboard.insightsHeading')}</h3>
              <Badge variant="outline" size="sm">
                {data.snapshot_summary?.count
                  ? t('adminDashboard.insightsSnapshotCount', { count: data.snapshot_summary.count })
                  : t('adminDashboard.insightsLiveMetrics')}
              </Badge>
              {data.snapshot_summary?.latest_date && (
                <span className="type-caption text-on-surface-variant">
                  {t('adminDashboard.insightsLatestSnapshot', {
                    date: formatDate(data.snapshot_summary.latest_date, undefined, locale),
                  })}
                </span>
              )}
            </div>
            <p className="type-caption text-on-surface-variant mt-0.5 mb-0">
              {t('adminDashboard.insightsSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={t('adminDashboard.filterInsightTypeAria')}
              value={insightTypeFilter}
              onChange={(e) => setInsightTypeFilter(e.target.value)}
              options={[
                { label: t('adminDashboard.insightAllDomains'), value: '' },
                { label: t('adminDashboard.insightTypeRevenue'), value: 'revenue' },
                { label: t('adminDashboard.insightTypeOperations'), value: 'operations' },
                { label: t('adminDashboard.insightTypeSupply'), value: 'supply' },
                { label: t('adminDashboard.insightTypeDemand'), value: 'demand' },
                { label: t('adminDashboard.insightTypeUser'), value: 'user' },
              ]}
            />
            <Select
              aria-label={t('adminDashboard.filterInsightPriorityAria')}
              value={insightActionableOnly}
              onChange={(e) => setInsightActionableOnly(e.target.value)}
              options={[
                { label: t('adminDashboard.insightAllPriority'), value: '' },
                { label: t('adminDashboard.insightActionableOnly'), value: 'true' },
              ]}
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={generatingInsights}
              disabled={generatingInsights}
              leftIcon={<AppIcon name="refresh" size="sm" />}
              onClick={() => void handleGenerateInsights()}
            >
              {t('adminDashboard.refreshInsights')}
            </Button>
          </div>
        </div>

        {insightsError ? (
          <ErrorState description={insightsError} onRetry={() => setInsightsRefresh((c) => c + 1)} />
        ) : insightsLoaded && insightsList.length === 0 ? (
          <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-6">
            <EmptyState
              title={t('adminDashboard.insightsEmptyTitle')}
              description={t('adminDashboard.insightsEmptyDesc')}
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="tonal"
                  isLoading={generatingInsights}
                  onClick={() => void handleGenerateInsights()}
                >
                  {t('adminDashboard.generateInsightsNow')}
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-4">
            {insightsList.map((insight) => {
              const typeMeta = INSIGHT_TYPE_META[insight.insight_type] ?? {
                labelKey: '',
                variant: 'neutral' as BadgeVariant,
              };
              const target = resolveInsightActionTarget(insight);
              return (
                <div
                  key={insight.id}
                  className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant={typeMeta.variant} size="sm">
                          {typeMeta.labelKey ? t(typeMeta.labelKey) : insight.insight_type}
                        </Badge>
                        {insight.is_actionable && (
                          <Badge variant="danger" size="sm">
                            {t('adminDashboard.actionRequired')}
                          </Badge>
                        )}
                      </div>
                      <span className="type-caption text-on-surface-variant">
                        {formatDate(insight.snapshot_date || insight.created_at, undefined, locale)}
                      </span>
                    </div>
                    {insight.title && (
                      <h4 className="type-label text-on-surface m-0">{insight.title}</h4>
                    )}
                    <p className="type-body-small text-on-surface-variant m-0 leading-relaxed">
                      {insight.message}
                    </p>
                  </div>

                  {target && (
                    <div className="pt-2 border-t border-outline-variant">
                      <Link
                        to={target.to}
                        className="inline-flex items-center gap-1.5 type-caption font-medium text-primary hover:underline"
                      >
                        <span>{t(target.labelKey)}</span>
                        <AppIcon name="arrow-right" size="xs" />
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Specialized Administration & Analytics Suites Hub */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="type-subtitle text-on-surface">{t('adminDashboard.suitesHeading')}</h3>
            <p className="type-caption text-on-surface-variant mt-0.5">
              {t('adminDashboard.suitesSubtitle')}
            </p>
          </div>
          <Badge variant="outline" size="sm">
            {t('adminDashboard.suitesBadge')}
          </Badge>
        </div>

        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-3 gap-4">
          {SUITE_MODULES.map((mod) => (
            <Link
              key={mod.to}
              to={mod.to}
              className="state focus-ring group rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5 hover:border-primary transition-colors flex flex-col justify-between"
            >
              <div>
                <div
                  className={`h-10 w-10 rounded-[var(--radius-chip)] border flex items-center justify-center mb-3 transition-standard ${mod.iconTone}`}
                >
                  <AppIcon name={mod.icon} size="nav" />
                </div>
                <h4 className="type-label text-on-surface mb-1 group-hover:text-primary transition-colors">
                  {t(mod.titleKey)}
                </h4>
                <p className="type-caption text-on-surface-variant leading-relaxed">
                  {t(mod.descKey)}
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-outline-variant flex items-center justify-between type-caption font-medium text-primary">
                <span>{t(mod.ctaKey)}</span>
                <AppIcon
                  name="arrow-right"
                  size="sm"
                  className="transition-transform duration-[var(--motion-fast)] group-hover:translate-x-1"
                />
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 5. Data Provenance Footer */}
      <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 flex flex-col min-[600px]:flex-row items-start min-[600px]:items-center justify-between gap-3 type-caption text-on-surface-variant">
        <div className="flex items-center gap-2">
          <AppIcon name="shield-check" size="sm" className="text-primary shrink-0" />
          <span>{t('adminDashboard.provenanceText')}</span>
        </div>
        <span className="type-caption font-mono text-on-surface-variant shrink-0">
          {t('adminDashboard.provenanceTag')}
        </span>
      </div>
    </WorkspacePage>
  );
};

export default AdminDashboard;
