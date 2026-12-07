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
  Badge,
  Button,
  DataTable,
  ErrorState,
  Icon,
  PageHeader,
  PageSkeleton,
  WorkspacePage,
  WorkspaceState,
  type ColumnDef,
  type IconName,
} from '@/components/ui';
import { useSEO } from '@/hooks';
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
  useSEO({
    title: 'Platform Financial & Revenue Analytics',
    description: 'Cumulative Gross Merchandise Value, order averages, and daily order volume.',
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
          error: extractApiErrorMessage(error, 'Failed to load revenue analytics data.'),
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
      toast.success('Financial orders ledger exported');
    } catch (error) {
      toast.error(extractApiErrorMessage(error, 'Failed to export financial report.'));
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
            title="Could not load revenue analytics"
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
    icon: IconName;
    iconTone: string;
    title: string;
    body: string;
    footerLabel: string;
    footerValue: React.ReactNode;
    footerClass: string;
    delay: number;
  }> = [
    {
      icon: 'trending_up',
      iconTone: 'bg-primary-container text-on-primary-container border-primary/20',
      title: '30-Day Recorded Volume',
      body: 'Sum of daily gross order totals returned by the executive analytics endpoint over the trailing 30-day window.',
      footerLabel: 'Trailing Total:',
      footerValue: formatCurrencyINR(summary.trailing30Total),
      footerClass: 'text-primary tabular-nums',
      delay: 0.08,
    },
    {
      icon: 'people',
      iconTone: 'bg-secondary-container text-on-secondary-container border-outline-variant',
      title: 'Active Marketplace Footprint',
      body: `Analytics currently span ${formatNumber(kpis.total_farmers, 0)} farmer accounts, ${formatNumber(kpis.total_buyers, 0)} buyer accounts, and ${formatNumber(kpis.total_products, 0)} listed products.`,
      footerLabel: 'Total Orders:',
      footerValue: formatNumber(kpis.total_orders, 0),
      footerClass: 'text-on-surface tabular-nums',
      delay: 0.12,
    },
    {
      icon: 'assignment',
      iconTone: 'bg-surface-container text-on-surface border-outline-variant',
      title: 'Reporting Coverage Note',
      body: 'Figures represent database order totals aggregated per day. External payment gateway settlement and refund reconciliation are not tracked here.',
      footerLabel: 'Active Order Days:',
      footerValue: `${summary.activeDaysCount} / ${revenueTrend.length}`,
      footerClass: 'text-on-surface tabular-nums',
      delay: 0.16,
    },
  ];

  const columns: ColumnDef<DailyRevenueRow>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (row) => <span className="type-label text-on-surface">{row.date}</span>,
    },
    {
      key: 'revenue',
      header: 'Daily GMV',
      align: 'right',
      render: (row) => (
        <span className="type-label text-on-surface tabular-nums">
          {formatCurrencyINR(row.revenue || 0)}
        </span>
      ),
    },
    {
      key: 'share',
      header: 'Share of 30d GMV',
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
      header: 'Activity',
      align: 'right',
      render: (row) => {
        const dayRev = row.revenue || 0;
        return (
          <Badge variant={dayRev > 0 ? 'success' : 'outline'} size="sm">
            {dayRev > 0 ? 'Recorded' : 'No Orders'}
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
          <p className="type-caption text-primary tabular-nums mt-0.5">{sharePct}% of 30d GMV</p>
        </div>
        <div className="text-right space-y-1">
          <p className="type-label text-on-surface tabular-nums">{formatCurrencyINR(dayRev)}</p>
          <Badge variant={dayRev > 0 ? 'success' : 'outline'} size="sm">
            {dayRev > 0 ? 'Recorded' : 'No Orders'}
          </Badge>
        </div>
      </div>
    );
  };

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title="Platform Financial & Revenue Analytics"
        description="Cumulative Gross Merchandise Value (GMV), order averages, buyer spend metrics, and daily order volume snapshots."
        badge={<Badge variant="brand">Revenue Reporting</Badge>}
        actions={
          <Button
            type="button"
            variant="tonal"
            size="sm"
            leftIcon={<Icon name="download" size="sm" />}
            onClick={handleExport}
            isLoading={exporting}
          >
            Export Orders Report
          </Button>
        }
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Top Metric Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title="Gross Merchandise Value"
          value={formatCurrencyINR(summary.gmv)}
          icon={<Icon name="currency_rupee" size="sm" />}
          description="Cumulative recorded order volume"
          variant="emerald"
          delay={0}
        />
        <KPICard
          title="Recorded Orders"
          value={formatNumber(kpis.total_orders, 0)}
          icon={<Icon name="shopping_bag" size="sm" />}
          description="Total platform orders tracked"
          variant="brand"
          delay={0.05}
        />
        <KPICard
          title="Average Order Value"
          value={formatCurrencyINR(summary.aov)}
          icon={<Icon name="trending_up" size="sm" />}
          description="Mean GMV per recorded order"
          variant="info"
          delay={0.1}
        />
        <KPICard
          title="Spend per Registered Buyer"
          value={formatCurrencyINR(summary.buyerLtv)}
          icon={<Icon name="people" size="sm" />}
          description="Cumulative GMV divided by buyers"
          variant="purple"
          delay={0.15}
        />
      </div>

      {/* 3. Main Visualization */}
      <ChartCard
        icon="currency_rupee"
        title="30-Day Platform Revenue Velocity"
        description="Daily Gross Merchandise Value from recorded platform orders over the trailing window."
        loading={loading}
        isEmpty={revenueTrend.length === 0}
        emptyMessage="No revenue velocity snapshots recorded yet."
        heightClassName="h-80"
        headerAction={
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant type-caption">
            <ChartSwatch color={CHART_SERIES_COLORS[0]} />
            <span className="text-on-surface-variant">Peak Day:</span>
            <span className="font-medium text-on-surface tabular-nums">
              {formatCurrencyINR(summary.peakRevenue)}
            </span>
          </div>
        }
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>
              Trailing 30-Day GMV:{' '}
              <strong className="font-medium text-on-surface">
                {formatCurrencyINR(summary.trailing30Total)}
              </strong>
            </span>
            <span>
              Days with order activity: {summary.activeDaysCount} of {revenueTrend.length}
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
              content={<ChartTooltip valueFormatter={(val) => formatCurrencyINR(val)} />}
              cursor={CHART_LINE_CURSOR}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              name="Daily GMV"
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
            key={card.title}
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
                <Icon name={card.icon} size="sm" />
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
              <Icon name="currency_rupee" size="md" className="text-primary shrink-0" />
              <h3 className="type-subtitle text-on-surface">Daily Revenue Breakdown</h3>
            </div>
            <span className="type-caption font-medium text-on-surface-variant tabular-nums">
              Recent {Math.min(revenueTrend.length, 10)} Recorded Days
            </span>
          </div>
        }
        columns={columns}
        data={recentDaysRows}
        isLoading={loading}
        skeletonRows={5}
        renderMobileRow={renderMobileRow}
        emptyState={{
          icon: <Icon name="currency_rupee" size="lg" className="text-on-surface-variant" />,
          title: 'No revenue breakdown entries available',
          description: 'Daily order totals appear here once marketplace transactions are recorded.',
        }}
      />
    </WorkspacePage>
  );
};

export default RevenueAnalytics;
