import React, { useEffect, useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  PageHeader,
  Badge,
  Button,
  Icon,
  PageSkeleton,
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  type BadgeVariant,
} from '@/components/ui';
import {
  KPICard,
  AdminChartTooltip,
  AdminAnalyticsNav,
} from '../components';
import {
  adminAnalyticsService,
  type AdminMarketplaceData,
} from '../services/adminAnalyticsService';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';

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
    color: 'var(--color-inverse-primary)',
    label: 'In Transit / Shipped',
    badgeVariant: 'brand',
  },
  confirmed: {
    color: 'var(--color-outline)',
    label: 'Confirmed / Processing',
    badgeVariant: 'info',
  },
  pending: {
    color: 'var(--color-warning)',
    label: 'Pending Payment',
    badgeVariant: 'warning',
  },
  cancelled: {
    color: 'var(--color-error)',
    label: 'Cancelled / Refunded',
    badgeVariant: 'danger',
  },
};

const CATEGORY_COLORS = [
  'var(--color-primary)',
  'var(--color-warning)',
  'var(--color-inverse-primary)',
  'var(--color-success)',
  'var(--color-error)',
  'var(--color-outline)',
];

export const MarketplaceAnalytics: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<AdminMarketplaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let isMounted = true;
    adminAnalyticsService
      .getMarketplaceAnalytics()
      .then((res) => {
        if (isMounted) setData(res);
      })
      .catch((err) => {
        console.error('Failed to load marketplace analytics:', err);
        if (isMounted) toast.error('Failed to load marketplace analytics data');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleExport = async () => {
    setExporting(true);
    try {
      await adminAnalyticsService.exportReport('orders');
      toast.success('Marketplace orders report exported successfully');
    } catch {
      toast.error('Failed to export orders report');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return <PageSkeleton />;
  }

  const orderStatuses = data?.order_status || [];
  const topCategories = data?.top_categories || [];

  const totalOrdersCalc = orderStatuses.reduce((acc, curr) => acc + (curr.count || 0), 0);
  const totalOrders = data?.total_orders ?? totalOrdersCalc;

  const deliveredCount =
    orderStatuses.find((s) => s.status.toLowerCase() === 'delivered')?.count ??
    data?.delivered_orders ??
    0;

  const pendingCount =
    orderStatuses.find((s) => s.status.toLowerCase() === 'pending')?.count ??
    data?.pending_orders ??
    0;

  const cancelledCount =
    orderStatuses.find((s) => s.status.toLowerCase() === 'cancelled')?.count ?? 0;

  const activePipelineCount =
    orderStatuses
      .filter((s) => ['confirmed', 'shipped', 'pending'].includes(s.status.toLowerCase()))
      .reduce((acc, curr) => acc + (curr.count || 0), 0);

  const fulfillmentRate =
    totalOrders > 0 ? Math.round((deliveredCount / totalOrders) * 100) : 0;
  const cancellationRate =
    totalOrders > 0 ? ((cancelledCount / totalOrders) * 100).toFixed(1) : '0';

  const getStatusConfig = (rawStatus: string) => {
    const key = rawStatus.toLowerCase();
    return (
      STATUS_COLOR_MAP[key] || {
        color: 'var(--color-outline)',
        label: rawStatus,
        badgeVariant: 'outline' as BadgeVariant,
      }
    );
  };

  const orderChartData = orderStatuses.map((item) => {
    const config = getStatusConfig(item.status);
    return {
      name: config.label,
      rawStatus: item.status,
      value: item.count,
      color: config.color,
    };
  });

  return (
    <div className="w-full space-y-6 pb-12">
      {/* ── Page Header ── */}
      <PageHeader
        title="Marketplace & Order Pipeline"
        description="Comprehensive order lifecycle fulfillment, stage distribution, category demand shares, and transactional platform health."
        badge={<Badge variant="brand">Marketplace Intelligence</Badge>}
        backLink={{
          to: '/dashboard/admin/executive',
          label: 'Executive Hub',
        }}
        actions={
          <Button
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

      {/* ── Cockpit Sub-Navigation ── */}
      <AdminAnalyticsNav />

      {/* ── Top Metric Bento (4 KPIs) ── */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title="Total Orders"
          value={totalOrders.toLocaleString('en-IN')}
          icon={<Icon name="shopping_bag" size="sm" />}
          description="All recorded platform orders"
          variant="brand"
          delay={0}
        />
        <KPICard
          title="Delivered / Fulfilled"
          value={deliveredCount.toLocaleString('en-IN')}
          icon={<Icon name="check_circle" size="sm" />}
          deltaLabel={`${fulfillmentRate}% fulfillment rate`}
          description="Completed farm-to-table deliveries"
          variant="emerald"
          delay={0.05}
        />
        <KPICard
          title="In-Flight Pipeline"
          value={activePipelineCount.toLocaleString('en-IN')}
          icon={<Icon name="schedule" size="sm" />}
          deltaLabel={`${pendingCount} awaiting processing`}
          description="Pending, confirmed, or in-transit"
          variant="info"
          delay={0.1}
        />
        <KPICard
          title="Cancelled / Disrupted"
          value={cancelledCount.toLocaleString('en-IN')}
          icon={<Icon name="error" size="sm" />}
          deltaLabel={`${cancellationRate}% cancellation share`}
          description="Aborted or returned orders"
          variant="warning"
          delay={0.15}
        />
      </div>

      {/* ── Visualizations (Order Status Donut + Top Categories Bar) ── */}
      <div className="grid grid-cols-1 min-[1200px]:grid-cols-12 gap-4 min-[600px]:gap-6">
        {/* Left: Order Status Donut & Stage Pills */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25 }}
          className="min-[1200px]:col-span-6 rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6 flex flex-col justify-between min-w-0"
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Icon name="bar_chart" size="md" className="text-primary shrink-0" />
              <h3 className="[font:var(--type-subtitle)] text-on-surface">
                Order Status Distribution
              </h3>
            </div>
            <p className="[font:var(--type-caption)] text-on-surface-variant mb-4">
              Real-time proportion of active order fulfillment states.
            </p>

            <div className="h-64 w-full relative flex items-center justify-center">
              {orderChartData.length > 0 ? (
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
                        <AdminChartTooltip
                          valueFormatter={(val) =>
                            `${val.toLocaleString('en-IN')} orders (${totalOrders > 0 ? ((val / totalOrders) * 100).toFixed(1) : 0}%)`
                          }
                        />
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center [font:var(--type-caption)] text-on-surface-variant">
                  No orders recorded.
                </div>
              )}

              {/* Center Metric */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
                  Total
                </span>
                <span className="[font:var(--type-title)] font-medium text-on-surface tabular-nums">
                  {totalOrders.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Custom Status Chips Grid */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2.5 mt-4">
              {orderStatuses.map((item, idx) => {
                const config = getStatusConfig(item.status);
                const pct = totalOrders > 0 ? ((item.count / totalOrders) * 100).toFixed(1) : '0';

                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: config.color }}
                      />
                      <span className="[font:var(--type-caption)] font-medium text-on-surface capitalize truncate">
                        {item.status}
                      </span>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="[font:var(--type-caption)] font-medium text-on-surface">
                        {item.count}
                      </span>
                      <span className="[font:var(--type-caption)] text-on-surface-variant ml-1">
                        ({pct}%)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-outline-variant [font:var(--type-caption)] text-on-surface-variant flex items-center justify-between">
            <span>Fulfillment Velocity</span>
            <span className="font-medium text-success flex items-center gap-1">
              <Icon name="check" size="sm" /> High Reliability
            </span>
          </div>
        </motion.div>

        {/* Right: Top Product Categories Bar Chart */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, delay: 0.08 }}
          className="min-[1200px]:col-span-6 rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6 flex flex-col justify-between min-w-0"
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Icon name="bar_chart" size="md" className="text-primary shrink-0" />
              <h3 className="[font:var(--type-subtitle)] text-on-surface">
                Top Agricultural Categories
              </h3>
            </div>
            <p className="[font:var(--type-caption)] text-on-surface-variant mb-4">
              Catalog depth and listing volume ranked by major crop categories.
            </p>

            <div className="h-64 w-full min-w-0">
              {topCategories.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topCategories}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      vertical={true}
                      stroke="var(--color-outline-variant)"
                      strokeOpacity={0.5}
                    />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={8}
                      tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                      allowDecimals={false}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={8}
                      tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface)' }}
                      tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)}
                      width={96}
                    />
                    <Tooltip
                      content={<AdminChartTooltip suffix=" listings" />}
                      cursor={{ fill: 'var(--color-surface-variant)', opacity: 0.4 }}
                    />
                    <Bar
                      dataKey="value"
                      name="Listings"
                      radius={[0, 6, 6, 0]}
                      maxBarSize={28}
                      isAnimationActive={!prefersReducedMotion}
                    >
                      {topCategories.map((_, index) => (
                        <Cell
                          key={`cell-cat-${index}`}
                          fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center [font:var(--type-caption)] text-on-surface-variant">
                  No category listings found.
                </div>
              )}
            </div>

            {/* Category Leaderboard */}
            <div className="space-y-2 mt-4">
              {topCategories.slice(0, 3).map((cat, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant [font:var(--type-caption)]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-6 w-6 rounded-[var(--radius-xs)] bg-primary-container text-on-primary-container font-medium flex items-center justify-center shrink-0 tabular-nums">
                      #{idx + 1}
                    </span>
                    <span className="font-medium text-on-surface truncate">
                      {cat.name}
                    </span>
                  </div>
                  <span className="font-medium text-on-surface tabular-nums shrink-0">
                    {cat.value.toLocaleString('en-IN')} items
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-outline-variant [font:var(--type-caption)] text-on-surface-variant flex items-center justify-between">
            <span>Leading Segment</span>
            <span className="font-medium text-on-surface flex items-center gap-1">
              <Icon name="sell" size="sm" className="text-primary" />
              {topCategories[0]?.name || 'Produce'}
            </span>
          </div>
        </motion.div>
      </div>

      {/* ── Order Status Pipeline Table ── */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, delay: 0.14 }}
        className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Icon name="shopping_bag" size="md" className="text-primary shrink-0" />
            <h3 className="[font:var(--type-subtitle)] text-on-surface">
              Order Lifecycle Breakdown
            </h3>
          </div>
          <span className="[font:var(--type-caption)] font-medium text-on-surface-variant tabular-nums">
            {orderStatuses.length} Stages Monitored
          </span>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-3 min-[600px]:px-[var(--space-4)] whitespace-nowrap">
                <span className="min-[600px]:hidden">Stage</span>
                <span className="hidden min-[600px]:inline">Lifecycle Stage</span>
              </TableHead>
              <TableHead className="px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                Orders
              </TableHead>
              <TableHead className="hidden min-[600px]:table-cell px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                Volume Share
              </TableHead>
              <TableHead className="hidden min-[840px]:table-cell px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                Operational SLA
              </TableHead>
              <TableHead className="px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                <span className="min-[600px]:hidden">Status</span>
                <span className="hidden min-[600px]:inline">Status Health</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orderStatuses.length > 0 ? (
              orderStatuses.map((row, idx) => {
                const key = row.status.toLowerCase();
                const config = getStatusConfig(row.status);
                const pct =
                  totalOrders > 0 ? ((row.count / totalOrders) * 100).toFixed(1) : '0';

                const slaMap: Record<string, string> = {
                  delivered: 'Completed',
                  shipped: '1-2 Days Transit',
                  confirmed: '< 24 Hours Prep',
                  pending: 'Awaiting Auth',
                  cancelled: 'Archived',
                };

                return (
                  <TableRow key={idx}>
                    <TableCell className="px-3 min-[600px]:px-[var(--space-4)] whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: config.color }}
                        />
                        <span className="[font:var(--type-label)] text-on-surface capitalize">
                          {row.status}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="px-3 min-[600px]:px-[var(--space-4)] text-right [font:var(--type-label)] text-on-surface whitespace-nowrap tabular-nums">
                      <span>{row.count.toLocaleString('en-IN')}</span>
                      <span className="min-[600px]:hidden block [font:var(--type-caption)] font-normal text-on-surface-variant tabular-nums">
                        {pct}%
                      </span>
                    </TableCell>
                    <TableCell className="hidden min-[600px]:table-cell px-3 min-[600px]:px-[var(--space-4)] text-right [font:var(--type-caption)] font-medium text-on-surface-variant whitespace-nowrap tabular-nums">
                      {pct}%
                    </TableCell>
                    <TableCell className="hidden min-[840px]:table-cell px-3 min-[600px]:px-[var(--space-4)] text-right [font:var(--type-caption)] text-on-surface-variant font-medium whitespace-nowrap">
                      {slaMap[key] || 'Standard SLA'}
                    </TableCell>
                    <TableCell className="px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                      <Badge variant={config.badgeVariant} size="sm">
                        {key === 'cancelled'
                          ? 'Flagged'
                          : key === 'delivered'
                          ? 'Optimal'
                          : 'In Progress'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-8 text-on-surface-variant [font:var(--type-caption)]"
                >
                  No order statuses recorded yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </motion.div>
    </div>
  );
};

export default MarketplaceAnalytics;
