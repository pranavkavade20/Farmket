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
  Badge,
  Button,
  DataTable,
  ErrorState,
  Icon,
  PageHeader,
  PageSkeleton,
  WorkspacePage,
  WorkspaceState,
  type BadgeVariant,
  type ColumnDef,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { extractApiErrorMessage, formatNumber } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import {
  adminAnalyticsService,
  type AdminMarketplaceData,
  type OrderStatusData,
} from '../services/adminAnalyticsService';
import { computeMarketplaceOrderSummary } from '../utils/adminAnalyticsHelpers';
import { toast } from 'sonner';

interface MarketplaceFetchState {
  settledKey: string;
  data: AdminMarketplaceData | null;
  error: string | null;
}

interface OrderStatusRow extends OrderStatusData {
  id: string;
}

const STATUS_COLOR_MAP: Record<
  string,
  { color: string; label: string; badgeVariant: BadgeVariant }
> = {
  delivered: {
    color: 'var(--color-success)',
    label: 'Delivered',
    badgeVariant: 'success',
  },
  shipped: {
    color: CHART_SERIES_COLORS[1],
    label: 'In Transit / Shipped',
    badgeVariant: 'brand',
  },
  confirmed: {
    color: CHART_SERIES_COLORS[3],
    label: 'Confirmed / Processing',
    badgeVariant: 'info',
  },
  pending: {
    color: CHART_SERIES_COLORS[2],
    label: 'Pending Confirmation',
    badgeVariant: 'warning',
  },
  cancelled: {
    color: 'var(--color-error)',
    label: 'Cancelled',
    badgeVariant: 'danger',
  },
};

function getStatusConfig(rawStatus: string) {
  const key = rawStatus.toLowerCase();
  return (
    STATUS_COLOR_MAP[key] || {
      color: 'var(--color-outline)',
      label: rawStatus,
      badgeVariant: 'outline' as BadgeVariant,
    }
  );
}

export const MarketplaceAnalytics: React.FC = () => {
  useSEO({
    title: 'Marketplace & Order Pipeline',
    description: 'Order fulfillment metrics, stage distribution, and produce category demand shares.',
  });

  const prefersReducedMotion = useReducedMotion() ?? false;
  const [reloadTick, setReloadTick] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [fetchState, setFetchState] = useState<MarketplaceFetchState>({
    settledKey: '',
    data: null,
    error: null,
  });

  const requestKey = `marketplace|${reloadTick}`;
  const loading = fetchState.settledKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    adminAnalyticsService
      .getMarketplaceAnalytics()
      .then((res) => {
        if (cancelled) return;
        setFetchState({ settledKey: requestKey, data: res, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          error: extractApiErrorMessage(error, 'Failed to load marketplace analytics data.'),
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
      toast.success('Marketplace orders report exported');
    } catch (error) {
      toast.error(extractApiErrorMessage(error, 'Failed to export orders report.'));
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
            title="Could not load marketplace analytics"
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
      name: config.label,
      rawStatus: item.status,
      value: item.count,
      color: config.color,
    };
  });

  const columns: ColumnDef<OrderStatusRow>[] = [
    {
      key: 'status',
      header: 'Lifecycle Stage',
      render: (row) => {
        const config = getStatusConfig(row.status);
        return (
          <div className="flex items-center gap-2">
            <ChartSwatch color={config.color} size="md" />
            <span className="type-label text-on-surface capitalize">{row.status}</span>
          </div>
        );
      },
    },
    {
      key: 'count',
      header: 'Orders',
      align: 'right',
      render: (row) => (
        <span className="type-label text-on-surface tabular-nums">
          {formatNumber(row.count, 0)}
        </span>
      ),
    },
    {
      key: 'share',
      header: 'Volume Share',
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
      header: 'Pipeline State',
      align: 'right',
      render: (row) => {
        const key = row.status.toLowerCase();
        const config = getStatusConfig(row.status);
        return (
          <Badge variant={config.badgeVariant} size="sm">
            {key === 'cancelled'
              ? 'Cancelled'
              : key === 'delivered'
              ? 'Fulfilled'
              : 'In Pipeline'}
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
            <p className="type-label text-on-surface capitalize truncate">{row.status}</p>
            <p className="type-caption text-on-surface-variant tabular-nums">
              {formatNumber(row.count, 0)} orders ({pct}%)
            </p>
          </div>
        </div>
        <Badge variant={config.badgeVariant} size="sm">
          {key === 'cancelled' ? 'Cancelled' : key === 'delivered' ? 'Fulfilled' : 'Active'}
        </Badge>
      </div>
    );
  };

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title="Marketplace & Order Pipeline"
        description="Comprehensive order lifecycle fulfillment, stage distribution, category demand shares, and transaction health."
        badge={<Badge variant="brand">Marketplace Intelligence</Badge>}
        actions={
          <Button
            type="button"
            variant="tonal"
            size="sm"
            leftIcon={<Icon name="download" size="sm" />}
            onClick={handleExport}
            isLoading={exporting}
          >
            Export Orders CSV
          </Button>
        }
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Top Metric Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title="Total Orders"
          value={formatNumber(summary.totalOrders, 0)}
          icon={<Icon name="shopping_bag" size="sm" />}
          description="All recorded platform orders"
          variant="brand"
          delay={0}
        />
        <KPICard
          title="Delivered / Fulfilled"
          value={formatNumber(summary.deliveredCount, 0)}
          icon={<Icon name="check_circle" size="sm" />}
          deltaLabel={`${summary.fulfillmentRate}% fulfillment rate`}
          description="Completed deliveries"
          variant="emerald"
          delay={0.05}
        />
        <KPICard
          title="In-Flight Pipeline"
          value={formatNumber(summary.activePipelineCount, 0)}
          icon={<Icon name="schedule" size="sm" />}
          deltaLabel={`${summary.pendingCount} awaiting processing`}
          description="Pending, confirmed, or in-transit"
          variant="info"
          delay={0.1}
        />
        <KPICard
          title="Cancelled"
          value={formatNumber(summary.cancelledCount, 0)}
          icon={<Icon name="error" size="sm" />}
          deltaLabel={`${summary.cancellationRate}% cancellation share`}
          description="Cancelled orders"
          variant="warning"
          delay={0.15}
        />
      </div>

      {/* 3. Visualizations */}
      <div className="grid grid-cols-1 min-[1200px]:grid-cols-12 gap-4 min-[600px]:gap-6">
        <ChartCard
          className="min-[1200px]:col-span-6"
          icon="bar_chart"
          title="Order Status Distribution"
          description="Proportion of order fulfillment states across all transactions."
          loading={loading}
          isEmpty={orderChartData.length === 0}
          emptyMessage="No orders recorded yet."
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
                        {item.status}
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
                        `${formatNumber(val, 0)} orders (${
                          summary.totalOrders > 0
                            ? ((val / summary.totalOrders) * 100).toFixed(1)
                            : 0
                        }%)`
                      }
                    />
                  }
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="type-overline text-on-surface-variant">Total</span>
              <span className="type-title font-medium text-on-surface tabular-nums">
                {formatNumber(summary.totalOrders, 0)}
              </span>
            </div>
          </div>
        </ChartCard>

        <ChartCard
          className="min-[1200px]:col-span-6"
          icon="sell"
          title="Top Agricultural Categories"
          description="Catalog depth and listing volume ranked by major crop categories."
          loading={loading}
          isEmpty={topCategories.length === 0}
          emptyMessage="No category listings found."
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
                    {formatNumber(cat.value, 0)} items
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
                  content={<ChartTooltip suffix=" listings" />}
                  cursor={CHART_BAR_CURSOR}
                />
                <Bar
                  dataKey="value"
                  name="Listings"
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
              <Icon name="shopping_bag" size="md" className="text-primary shrink-0" />
              <h3 className="type-subtitle text-on-surface">Order Lifecycle Breakdown</h3>
            </div>
            <span className="type-caption font-medium text-on-surface-variant tabular-nums">
              {statusRows.length} Stages Monitored
            </span>
          </div>
        }
        columns={columns}
        data={statusRows}
        isLoading={loading}
        skeletonRows={5}
        renderMobileRow={renderMobileRow}
        emptyState={{
          icon: <Icon name="shopping_bag" size="lg" className="text-on-surface-variant" />,
          title: 'No order statuses recorded yet',
          description: 'Status distribution rows appear automatically once orders are placed.',
        }}
      />
    </WorkspacePage>
  );
};

export default MarketplaceAnalytics;
