import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from 'framer-motion';
import {
  CHART_AXIS_LABEL_TICK_STYLE,
  CHART_AXIS_TICK_STYLE,
  CHART_BAR_CURSOR,
  CHART_SERIES_COLORS,
  CHART_VERTICAL_GRID_PROPS,
  ChartCard,
  ChartSwatch,
  ChartTooltip,
  KPICard,
  getChartSeriesColor,
  truncateChartLabel,
} from '@/components/charts';
import {
  AppIcon,
  Badge,
  Button,
  DataTable,
  ErrorState,
  PageHeader,
  PageSkeleton,
  WorkspacePage,
  WorkspaceState,
  type BadgeVariant,
  type ColumnDef,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { translateActive, useI18n } from '@/i18n/I18nContext';
import { getOrderStatusLabel } from '@/i18n/labels';
import { extractApiErrorMessage, formatNumber } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import {
  adminAnalyticsService,
  type AdminDemandOverviewData,
  type AdminMarketplaceData,
  type OrderStatusData,
} from '../services/adminAnalyticsService';
import { computeMarketplaceOrderSummary } from '../utils/adminAnalyticsHelpers';
import { toast } from 'sonner';

interface MarketplaceFetchState {
  settledKey: string;
  data: AdminMarketplaceData | null;
  demandOverview: AdminDemandOverviewData | null;
  error: string | null;
}

interface OrderStatusRow extends OrderStatusData {
  id: string;
}

const STATUS_COLOR_MAP: Record<
  string,
  { color: string; labelKey: string; badgeVariant: BadgeVariant }
> = {
  delivered: {
    color: 'var(--color-success)',
    labelKey: 'adminMarketplace.statusDelivered',
    badgeVariant: 'success',
  },
  shipped: {
    color: CHART_SERIES_COLORS[1],
    labelKey: 'adminMarketplace.statusShipped',
    badgeVariant: 'brand',
  },
  processing: {
    color: CHART_SERIES_COLORS[3],
    labelKey: 'adminMarketplace.statusProcessing',
    badgeVariant: 'info',
  },
  pending: {
    color: CHART_SERIES_COLORS[2],
    labelKey: 'adminMarketplace.statusPending',
    badgeVariant: 'warning',
  },
  cancelled: {
    color: 'var(--color-error)',
    labelKey: 'adminMarketplace.statusCancelled',
    badgeVariant: 'danger',
  },
};

function getStatusConfig(rawStatus: string) {
  const key = rawStatus.toLowerCase();
  return (
    STATUS_COLOR_MAP[key] || {
      color: 'var(--color-outline)',
      labelKey: '',
      badgeVariant: 'outline' as BadgeVariant,
    }
  );
}

export const MarketplaceAnalytics: React.FC = () => {
  const { t } = useI18n();
  useSEO({
    title: t('adminMarketplace.seoTitle'),
    description: t('adminMarketplace.seoDesc'),
  });

  const prefersReducedMotion = useReducedMotion() ?? false;
  const [reloadTick, setReloadTick] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [fetchState, setFetchState] = useState<MarketplaceFetchState>({
    settledKey: '',
    data: null,
    demandOverview: null,
    error: null,
  });

  const requestKey = `marketplace|${reloadTick}`;
  const loading = fetchState.settledKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      adminAnalyticsService.getMarketplaceAnalytics(),
      adminAnalyticsService.getDemandOverview().catch(() => null),
    ])
      .then(([res, demandRes]) => {
        if (cancelled) return;
        setFetchState({
          settledKey: requestKey,
          data: res,
          demandOverview: demandRes,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          demandOverview: prev.demandOverview,
          error: extractApiErrorMessage(error, translateActive('adminMarketplace.loadErrorFallback')),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await adminAnalyticsService.exportReport('orders');
      toast.success(t('adminMarketplace.exportSuccess'));
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('adminMarketplace.exportError')));
    } finally {
      setExporting(false);
    }
  };

  const data = fetchState.data;
  const statusRows = useMemo<OrderStatusRow[]>(
    () =>
      (data?.order_status || []).map((row, idx) => ({
        ...row,
        id: `${row.status}-${idx}`,
      })),
    [data?.order_status]
  );

  if (loading && !data) {
    return (
      <WorkspacePage>
        <PageSkeleton padded={false} />
      </WorkspacePage>
    );
  }

  if (!loading && fetchState.error && !data) {
    return (
      <WorkspacePage>
        <WorkspaceState>
          <ErrorState
            title={t('adminMarketplace.loadErrorTitle')}
            description={fetchState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            retrying={loading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const topCategories = data?.top_categories || [];
  const summary = computeMarketplaceOrderSummary(data);

  const orderChartData = statusRows.map((item) => {
    const config = getStatusConfig(item.status);
    return {
      name: config.labelKey ? t(config.labelKey) : getOrderStatusLabel(t, item.status),
      rawStatus: item.status,
      value: item.count,
      color: config.color,
    };
  });

  const columns: ColumnDef<OrderStatusRow>[] = [
    {
      key: 'status',
      header: t('adminMarketplace.colStage'),
      render: (row) => {
        const config = getStatusConfig(row.status);
        return (
          <div className="flex items-center gap-2">
            <ChartSwatch color={config.color} size="md" />
            <span className="type-label text-on-surface capitalize">
              {getOrderStatusLabel(t, row.status)}
            </span>
          </div>
        );
      },
    },
    {
      key: 'count',
      header: t('adminMarketplace.colOrders'),
      align: 'right',
      render: (row) => (
        <span className="type-label text-on-surface tabular-nums">
          {formatNumber(row.count, 0)}
        </span>
      ),
    },
    {
      key: 'share',
      header: t('adminMarketplace.colShare'),
      align: 'right',
      render: (row) => {
        const pct =
          summary.totalOrders > 0 ? ((row.count / summary.totalOrders) * 100).toFixed(1) : '0';
        return (
          <span className="type-caption font-medium text-on-surface-variant tabular-nums">
            {pct}%
          </span>
        );
      },
    },
    {
      key: 'health',
      header: t('adminMarketplace.colHealth'),
      align: 'right',
      render: (row) => {
        const key = row.status.toLowerCase();
        const config = getStatusConfig(row.status);
        return (
          <Badge variant={config.badgeVariant} size="sm">
            {key === 'cancelled'
              ? t('adminMarketplace.statusCancelled')
              : key === 'delivered'
              ? t('adminMarketplace.stateFulfilled')
              : t('adminMarketplace.stateInPipeline')}
          </Badge>
        );
      },
    },
  ];

  const renderMobileRow = (row: OrderStatusRow) => {
    const key = row.status.toLowerCase();
    const config = getStatusConfig(row.status);
    const pct =
      summary.totalOrders > 0 ? ((row.count / summary.totalOrders) * 100).toFixed(1) : '0';

    return (
      <div className="p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ChartSwatch color={config.color} size="md" />
          <div className="min-w-0">
            <p className="type-label text-on-surface capitalize truncate">
              {getOrderStatusLabel(t, row.status)}
            </p>
            <p className="type-caption text-on-surface-variant tabular-nums">
              {t('adminMarketplace.mobileRowOrders', {
                count: formatNumber(row.count, 0),
                pct,
              })}
            </p>
          </div>
        </div>
        <Badge variant={config.badgeVariant} size="sm">
          {key === 'cancelled'
            ? t('adminMarketplace.statusCancelled')
            : key === 'delivered'
            ? t('adminMarketplace.stateFulfilled')
            : t('adminMarketplace.stateActive')}
        </Badge>
      </div>
    );
  };

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title={t('adminMarketplace.title')}
        description={t('adminMarketplace.description')}
        badge={<Badge variant="brand">{t('adminMarketplace.badge')}</Badge>}
        actions={
          <Button
            type="button"
            variant="tonal"
            size="sm"
            leftIcon={<AppIcon name="download" size="sm" />}
            onClick={handleExport}
            isLoading={exporting}
          >
            {t('adminMarketplace.exportBtn')}
          </Button>
        }
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Top Metric Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title={t('adminMarketplace.kpiTotalOrders')}
          value={formatNumber(summary.totalOrders, 0)}
          icon={<AppIcon name="bag" size="md" />}
          description={t('adminMarketplace.kpiTotalOrdersDesc')}
          variant="brand"
          delay={0}
        />
        <KPICard
          title={t('adminMarketplace.kpiDelivered')}
          value={formatNumber(summary.deliveredCount, 0)}
          icon={<AppIcon name="check-circle" size="md" />}
          deltaLabel={t('adminMarketplace.kpiFulfillmentDelta', { rate: summary.fulfillmentRate })}
          description={t('adminMarketplace.kpiDeliveredDesc')}
          variant="emerald"
          delay={0.05}
        />
        <KPICard
          title={t('adminMarketplace.kpiPipeline')}
          value={formatNumber(summary.activePipelineCount, 0)}
          icon={<AppIcon name="clock" size="md" />}
          deltaLabel={t('adminMarketplace.kpiAwaitingDelta', { count: summary.pendingCount })}
          description={t('adminMarketplace.kpiPipelineDesc')}
          variant="info"
          delay={0.1}
        />
        <KPICard
          title={t('adminMarketplace.kpiCancelled')}
          value={formatNumber(summary.cancelledCount, 0)}
          icon={<AppIcon name="alert-circle" size="md" />}
          deltaLabel={t('adminMarketplace.kpiCancelDelta', { rate: summary.cancellationRate })}
          description={t('adminMarketplace.kpiCancelledDesc')}
          variant="warning"
          delay={0.15}
        />
      </div>

      {/* 3. Visualizations */}
      <div className="grid grid-cols-1 min-[1200px]:grid-cols-12 gap-4 min-[600px]:gap-6">
        <ChartCard
          className="min-[1200px]:col-span-6"
          icon="chart-bar"
          title={t('adminMarketplace.statusChartTitle')}
          description={t('adminMarketplace.statusChartDesc')}
          loading={loading}
          isEmpty={orderChartData.length === 0}
          emptyMessage={t('adminMarketplace.statusChartEmpty')}
          heightClassName="h-auto"
          footer={
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {statusRows.map((item, idx) => {
                const config = getStatusConfig(item.status);
                const pct =
                  summary.totalOrders > 0
                    ? ((item.count / summary.totalOrders) * 100).toFixed(1)
                    : '0';

                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ChartSwatch color={config.color} size="md" />
                      <span className="type-caption font-medium text-on-surface capitalize truncate">
                        {getOrderStatusLabel(t, item.status)}
                      </span>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="type-caption font-medium text-on-surface">
                        {item.count}
                      </span>
                      <span className="type-caption text-on-surface-variant ml-1">({pct}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          }
        >
          <div className="h-64 w-full relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={orderChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={4}
                  dataKey="value"
                  nameKey="name"
                  stroke="none"
                  isAnimationActive={!prefersReducedMotion}
                >
                  {orderChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(val) =>
                        t('adminMarketplace.tooltipOrders', {
                          count: formatNumber(val, 0),
                          pct:
                            summary.totalOrders > 0
                              ? ((val / summary.totalOrders) * 100).toFixed(1)
                              : 0,
                        })
                      }
                    />
                  }
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="type-overline text-on-surface-variant">
                {t('adminMarketplace.totalLabel')}
              </span>
              <span className="type-title font-medium text-on-surface tabular-nums">
                {formatNumber(summary.totalOrders, 0)}
              </span>
            </div>
          </div>
        </ChartCard>

        <ChartCard
          className="min-[1200px]:col-span-6"
          icon="tag"
          title={t('adminMarketplace.topCatsTitle')}
          description={t('adminMarketplace.topCatsDesc')}
          loading={loading}
          isEmpty={topCategories.length === 0}
          emptyMessage={t('adminMarketplace.topCatsEmpty')}
          heightClassName="h-auto"
          footer={
            <div className="w-full space-y-2">
              {topCategories.slice(0, 3).map((cat, idx) => (
                <div
                  key={cat.name}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant type-caption"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-6 w-6 rounded-[var(--radius-xs)] bg-primary-container text-on-primary-container font-medium flex items-center justify-center shrink-0 tabular-nums">
                      #{idx + 1}
                    </span>
                    <span className="font-medium text-on-surface truncate">{cat.name}</span>
                  </div>
                  <span className="font-medium text-on-surface tabular-nums shrink-0">
                    {t('adminMarketplace.itemsCount', { count: formatNumber(cat.value, 0) })}
                  </span>
                </div>
              ))}
            </div>
          }
        >
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topCategories}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
              >
                <CartesianGrid {...CHART_VERTICAL_GRID_PROPS} />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  tick={CHART_AXIS_TICK_STYLE}
                  allowDecimals={false}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  tick={CHART_AXIS_LABEL_TICK_STYLE}
                  tickFormatter={(v: string) => truncateChartLabel(v, 12)}
                  width={96}
                />
                <Tooltip
                  content={<ChartTooltip suffix={t('adminMarketplace.listingsSuffix')} />}
                  cursor={CHART_BAR_CURSOR}
                />
                <Bar
                  dataKey="value"
                  name={t('adminMarketplace.seriesListings')}
                  radius={[0, 6, 6, 0]}
                  maxBarSize={28}
                  isAnimationActive={!prefersReducedMotion}
                >
                  {topCategories.map((_, index) => (
                    <Cell key={`cell-cat-${index}`} fill={getChartSeriesColor(index)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* 4. Order Status Breakdown DataTable */}
      <DataTable
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AppIcon name="bag" size="md" className="text-primary shrink-0" />
              <h3 className="type-subtitle text-on-surface">{t('adminMarketplace.tableTitle')}</h3>
            </div>
            <span className="type-caption font-medium text-on-surface-variant tabular-nums">
              {t('adminMarketplace.stagesMonitored', { count: statusRows.length })}
            </span>
          </div>
        }
        columns={columns}
        data={statusRows}
        isLoading={loading}
        skeletonRows={5}
        renderMobileRow={renderMobileRow}
        emptyState={{
          icon: <AppIcon name="bag" size="xl" className="text-on-surface-variant" />,
          title: t('adminMarketplace.emptyTableTitle'),
          description: t('adminMarketplace.emptyTableDesc'),
        }}
      />

      {/* 5. Category Demand vs Supply Gap Overview (P7-FCT-01) */}
      {fetchState.demandOverview && (
        <section className="rounded-[var(--radius-card)] border border-outline-variant bg-surface overflow-hidden">
          <div className="px-4 min-[600px]:px-6 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="type-subtitle text-on-surface">
                {t('adminMarketplace.demandTitle', { days: fetchState.demandOverview.window_days })}
              </h3>
              <p className="type-caption text-on-surface-variant mt-0.5">
                {fetchState.demandOverview.methodology_note}
              </p>
            </div>
            <Badge
              variant={fetchState.demandOverview.summary.tight_supply_categories > 0 ? 'warning' : 'success'}
              size="sm"
            >
              {t('adminMarketplace.tightSupplyBadge', {
                count: fetchState.demandOverview.summary.tight_supply_categories,
              })}
            </Badge>
          </div>

          <div className="divide-y divide-outline-variant">
            {fetchState.demandOverview.categories.slice(0, 10).map((cat) => (
              <div
                key={cat.category_id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 min-[600px]:px-6 py-3"
              >
                <div>
                  <p className="type-label text-on-surface">{cat.category_name}</p>
                  <p className="type-caption text-on-surface-variant tabular-nums">
                    {t('adminMarketplace.demandRowStats', {
                      ordered: cat.units_ordered_30d,
                      stock: cat.total_available_stock,
                      listings: cat.active_listings,
                      waitlisted: cat.waitlist_buyers,
                    })}
                  </p>
                </div>
                <Badge
                  variant={
                    cat.supply_gap_indicator === 'tight'
                      ? 'warning'
                      : cat.supply_gap_indicator === 'surplus'
                        ? 'info'
                        : 'success'
                  }
                  size="sm"
                >
                  {cat.supply_gap_indicator === 'tight'
                    ? t('adminMarketplace.gapTight')
                    : cat.supply_gap_indicator === 'surplus'
                      ? t('adminMarketplace.gapSurplus')
                      : t('adminMarketplace.gapBalanced')}
                </Badge>
              </div>
            ))}
          </div>
        </section>
      )}
    </WorkspacePage>
  );
};

export default MarketplaceAnalytics;
