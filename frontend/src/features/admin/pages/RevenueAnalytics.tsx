import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { motion, useReducedMotion } from 'framer-motion';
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
  DataTable,
  ErrorState,
  PageHeader,
  PageSkeleton,
  WorkspacePage,
  WorkspaceState,
  type ColumnDef,
  type AppIconName,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { translateActive, useI18n } from '@/i18n/I18nContext';
import { extractApiErrorMessage, formatCurrencyINR, formatNumber } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import {
  adminAnalyticsService,
  type AdminExecutiveData,
  type TrendPoint,
} from '../services/adminAnalyticsService';
import { computeRevenueWindowSummary } from '../utils/adminAnalyticsHelpers';
import { toast } from 'sonner';

interface RevenueFetchState {
  settledKey: string;
  data: AdminExecutiveData | null;
  error: string | null;
}

interface DailyRevenueRow extends TrendPoint {
  id: string;
}

export const RevenueAnalytics: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('adminRevenue.seoTitle'),
    description: t('adminRevenue.seoDesc'),
  });

  const prefersReducedMotion = useReducedMotion() ?? false;
  const [reloadTick, setReloadTick] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [fetchState, setFetchState] = useState<RevenueFetchState>({
    settledKey: '',
    data: null,
    error: null,
  });

  const requestKey = `revenue|${reloadTick}`;
  const loading = fetchState.settledKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    adminAnalyticsService
      .getExecutiveOverview()
      .then((res) => {
        if (cancelled) return;
        setFetchState({ settledKey: requestKey, data: res, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          error: extractApiErrorMessage(error, translateActive('adminRevenue.loadErrorFallback')),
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
      toast.success(t('adminRevenue.exportSuccess'));
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('adminRevenue.exportError')));
    } finally {
      setExporting(false);
    }
  };

  const data = fetchState.data;
  const revenueTrend = useMemo(() => data?.revenue_trend || [], [data?.revenue_trend]);
  const recentDaysRows = useMemo<DailyRevenueRow[]>(
    () =>
      revenueTrend
        .slice(-10)
        .reverse()
        .map((row, idx) => ({ ...row, id: `${row.date}-${idx}` })),
    [revenueTrend]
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
            title={t('adminRevenue.loadErrorTitle')}
            description={fetchState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            retrying={loading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const kpis = data?.kpis || {
    total_farmers: 0,
    total_buyers: 0,
    total_products: 0,
    total_orders: 0,
    total_revenue: 0,
    new_farmers_month: 0,
    new_buyers_month: 0,
    new_products_month: 0,
    active_users: 0,
  };

  const summary = computeRevenueWindowSummary(
    kpis.total_revenue || 0,
    kpis.total_orders || 0,
    kpis.total_buyers || 0,
    revenueTrend
  );

  const summaryCards: Array<{
    key: string;
    icon: AppIconName;
    iconTone: string;
    title: string;
    body: string;
    footerLabel: string;
    footerValue: React.ReactNode;
    footerClass: string;
    delay: number;
  }> = [
    {
      key: 'volume',
      icon: 'trending-up',
      iconTone: 'bg-primary-container text-on-primary-container border-primary/20',
      title: t('adminRevenue.cardVolumeTitle'),
      body: t('adminRevenue.cardVolumeBody'),
      footerLabel: t('adminRevenue.cardVolumeFooter'),
      footerValue: formatCurrencyINR(summary.trailing30Total, { locale }),
      footerClass: 'text-primary tabular-nums',
      delay: 0.08,
    },
    {
      key: 'footprint',
      icon: 'users',
      iconTone: 'bg-secondary-container text-on-secondary-container border-outline-variant',
      title: t('adminRevenue.cardFootprintTitle'),
      body: t('adminRevenue.cardFootprintBody', {
        farmers: formatNumber(kpis.total_farmers, 0),
        buyers: formatNumber(kpis.total_buyers, 0),
        products: formatNumber(kpis.total_products, 0),
      }),
      footerLabel: t('adminRevenue.cardFootprintFooter'),
      footerValue: formatNumber(kpis.total_orders, 0),
      footerClass: 'text-on-surface tabular-nums',
      delay: 0.12,
    },
    {
      key: 'coverage',
      icon: 'clipboard',
      iconTone: 'bg-surface-container text-on-surface border-outline-variant',
      title: t('adminRevenue.cardCoverageTitle'),
      body: t('adminRevenue.cardCoverageBody'),
      footerLabel: t('adminRevenue.cardCoverageFooter'),
      footerValue: `${summary.activeDaysCount} / ${revenueTrend.length}`,
      footerClass: 'text-on-surface tabular-nums',
      delay: 0.16,
    },
  ];

  const columns: ColumnDef<DailyRevenueRow>[] = [
    {
      key: 'date',
      header: t('adminRevenue.colDate'),
      render: (row) => <span className="type-label text-on-surface">{row.date}</span>,
    },
    {
      key: 'revenue',
      header: t('adminRevenue.colDailyGmv'),
      align: 'right',
      render: (row) => (
        <span className="type-label text-on-surface tabular-nums">
          {formatCurrencyINR(row.revenue || 0, { locale })}
        </span>
      ),
    },
    {
      key: 'share',
      header: t('adminRevenue.colShare30d'),
      align: 'right',
      render: (row) => {
        const sharePct =
          summary.trailing30Total > 0
            ? (((row.revenue || 0) / summary.trailing30Total) * 100).toFixed(1)
            : '0.0';
        return (
          <span className="type-caption font-medium text-on-surface-variant tabular-nums">
            {sharePct}%
          </span>
        );
      },
    },
    {
      key: 'activity',
      header: t('adminRevenue.colActivity'),
      align: 'right',
      render: (row) => {
        const dayRev = row.revenue || 0;
        return (
          <Badge variant={dayRev > 0 ? 'success' : 'outline'} size="sm">
            {dayRev > 0 ? t('adminRevenue.statusRecorded') : t('adminRevenue.statusNoOrders')}
          </Badge>
        );
      },
    },
  ];

  const renderMobileRow = (row: DailyRevenueRow) => {
    const dayRev = row.revenue || 0;
    const sharePct =
      summary.trailing30Total > 0 ? ((dayRev / summary.trailing30Total) * 100).toFixed(1) : '0.0';

    return (
      <div className="p-4 flex items-center justify-between gap-3">
        <div>
          <p className="type-label text-on-surface">{row.date}</p>
          <p className="type-caption text-primary tabular-nums mt-0.5">
            {t('adminRevenue.mobileShareLine', { pct: sharePct })}
          </p>
        </div>
        <div className="text-right space-y-1">
          <p className="type-label text-on-surface tabular-nums">
            {formatCurrencyINR(dayRev, { locale })}
          </p>
          <Badge variant={dayRev > 0 ? 'success' : 'outline'} size="sm">
            {dayRev > 0 ? t('adminRevenue.statusRecorded') : t('adminRevenue.statusNoOrders')}
          </Badge>
        </div>
      </div>
    );
  };

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title={t('adminRevenue.title')}
        description={t('adminRevenue.description')}
        badge={<Badge variant="brand">{t('adminRevenue.badge')}</Badge>}
        actions={
          <Button
            type="button"
            variant="tonal"
            size="sm"
            leftIcon={<AppIcon name="download" size="sm" />}
            onClick={handleExport}
            isLoading={exporting}
          >
            {t('adminRevenue.exportBtn')}
          </Button>
        }
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Top Metric Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title={t('adminRevenue.kpiGmv')}
          value={formatCurrencyINR(summary.gmv, { locale })}
          icon={<AppIcon name="rupee" size="md" />}
          description={t('adminRevenue.kpiGmvDesc')}
          variant="emerald"
          delay={0}
        />
        <KPICard
          title={t('adminRevenue.kpiOrders')}
          value={formatNumber(kpis.total_orders, 0)}
          icon={<AppIcon name="bag" size="md" />}
          description={t('adminRevenue.kpiOrdersDesc')}
          variant="brand"
          delay={0.05}
        />
        <KPICard
          title={t('adminRevenue.kpiAov')}
          value={formatCurrencyINR(summary.aov, { locale })}
          icon={<AppIcon name="trending-up" size="md" />}
          description={t('adminRevenue.kpiAovDesc')}
          variant="info"
          delay={0.1}
        />
        <KPICard
          title={t('adminRevenue.kpiBuyerLtv')}
          value={formatCurrencyINR(summary.buyerLtv, { locale })}
          icon={<AppIcon name="users" size="md" />}
          description={t('adminRevenue.kpiBuyerLtvDesc')}
          variant="purple"
          delay={0.15}
        />
      </div>

      {/* 3. Main Visualization */}
      <ChartCard
        icon="rupee"
        title={t('adminRevenue.chartTitle')}
        description={t('adminRevenue.chartDesc')}
        loading={loading}
        isEmpty={revenueTrend.length === 0}
        emptyMessage={t('adminRevenue.chartEmpty')}
        heightClassName="h-80"
        headerAction={
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant type-caption">
            <ChartSwatch color={CHART_SERIES_COLORS[0]} />
            <span className="text-on-surface-variant">{t('adminRevenue.peakDay')}</span>
            <span className="font-medium text-on-surface tabular-nums">
              {formatCurrencyINR(summary.peakRevenue, { locale })}
            </span>
          </div>
        }
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>
              {t('adminRevenue.trailingGmv')}{' '}
              <strong className="font-medium text-on-surface">
                {formatCurrencyINR(summary.trailing30Total, { locale })}
              </strong>
            </span>
            <span>
              {t('adminRevenue.activeOrderDaysFooter', {
                active: summary.activeDaysCount,
                total: revenueTrend.length,
              })}
            </span>
          </div>
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={revenueTrend}
            margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
          >
            <defs>
              <linearGradient id="colorRevVelocity" x1="0" y1="0" x2="0" y2="1">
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
              name={t('adminRevenue.seriesDailyGmv')}
              stroke={CHART_SERIES_COLORS[0]}
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#colorRevVelocity)"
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

      {/* 4. Volume & Coverage Summary Bento */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-4">
        {summaryCards.map((card) => (
          <motion.div
            key={card.key}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion ? { duration: 0 } : { duration: 0.25, delay: card.delay }
            }
            className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-5 flex flex-col justify-between"
          >
            <div>
              <div
                className={`h-9 w-9 rounded-[var(--radius-chip)] border flex items-center justify-center mb-3 ${card.iconTone}`}
              >
                <AppIcon name={card.icon} size="md" />
              </div>
              <h4 className="type-label text-on-surface mb-1">{card.title}</h4>
              <p className="type-caption text-on-surface-variant leading-relaxed">{card.body}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-outline-variant flex items-center justify-between type-caption">
              <span className="text-on-surface-variant">{card.footerLabel}</span>
              <span className={`font-medium ${card.footerClass}`}>{card.footerValue}</span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* 5. Daily Revenue DataTable */}
      <DataTable
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AppIcon name="rupee" size="md" className="text-primary shrink-0" />
              <h3 className="type-subtitle text-on-surface">{t('adminRevenue.tableTitle')}</h3>
            </div>
            <span className="type-caption font-medium text-on-surface-variant tabular-nums">
              {t('adminRevenue.recentDaysBadge', { count: Math.min(revenueTrend.length, 10) })}
            </span>
          </div>
        }
        columns={columns}
        data={recentDaysRows}
        isLoading={loading}
        skeletonRows={5}
        renderMobileRow={renderMobileRow}
        emptyState={{
          icon: <AppIcon name="rupee" size="xl" className="text-on-surface-variant" />,
          title: t('adminRevenue.emptyTableTitle'),
          description: t('adminRevenue.emptyTableDesc'),
        }}
      />
    </WorkspacePage>
  );
};

export default RevenueAnalytics;
