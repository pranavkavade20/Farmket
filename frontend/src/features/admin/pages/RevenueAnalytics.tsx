import React, { useEffect, useState } from 'react';
import {
  AreaChart,
  Area,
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
  type IconName,
} from '@/components/ui';
import {
  KPICard,
  AdminChartTooltip,
  AdminAnalyticsNav,
} from '../components';
import {
  adminAnalyticsService,
  type AdminExecutiveData,
} from '../services/adminAnalyticsService';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';

export const RevenueAnalytics: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<AdminExecutiveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let isMounted = true;
    adminAnalyticsService
      .getExecutiveOverview()
      .then((res) => {
        if (isMounted) setData(res);
      })
      .catch((err) => {
        console.error('Failed to load revenue analytics:', err);
        if (isMounted) toast.error('Failed to load revenue analytics data');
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
      toast.success('Financial orders ledger exported successfully');
    } catch {
      toast.error('Failed to export financial report');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return <PageSkeleton />;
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

  const revenueTrend = data?.revenue_trend || [];
  const gmv = kpis.total_revenue || 0;
  const aov = kpis.total_orders > 0 ? gmv / kpis.total_orders : 0;
  const buyerLtv = kpis.total_buyers > 0 ? gmv / kpis.total_buyers : 0;
  const trailing30Total = revenueTrend.reduce((sum, p) => sum + (p.revenue || 0), 0);
  const activeDaysCount = revenueTrend.filter((p) => (p.revenue || 0) > 0).length;

  const fmtCurrency = (n: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(n);

  const peakRevenue = revenueTrend.reduce(
    (max, p) => ((p.revenue || 0) > max ? p.revenue || 0 : max),
    0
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
      footerValue: fmtCurrency(trailing30Total),
      footerClass: 'text-primary tabular-nums',
      delay: 0.08,
    },
    {
      icon: 'people',
      iconTone: 'bg-secondary-container text-on-secondary-container border-outline-variant',
      title: 'Active Marketplace Footprint',
      body: `Analytics currently span ${kpis.total_farmers.toLocaleString()} farmer accounts, ${kpis.total_buyers.toLocaleString()} buyer accounts, and ${kpis.total_products.toLocaleString()} listed products.`,
      footerLabel: 'Total Orders:',
      footerValue: kpis.total_orders.toLocaleString(),
      footerClass: 'text-on-surface tabular-nums',
      delay: 0.12,
    },
    {
      icon: 'assignment',
      iconTone: 'bg-surface-container text-on-surface border-outline-variant',
      title: 'Reporting Coverage Note',
      body: 'Figures represent database order totals aggregated per day. External payment gateway settlement and refund reconciliation are not tracked here.',
      footerLabel: 'Active Order Days:',
      footerValue: `${activeDaysCount} / ${revenueTrend.length}`,
      footerClass: 'text-on-surface tabular-nums',
      delay: 0.16,
    },
  ];

  return (
    <div className="w-full space-y-6 pb-12">
      {/* ── Page Header ── */}
      <PageHeader
        title="Platform Financial & Revenue Analytics"
        description="Cumulative Gross Merchandise Value (GMV), order averages, buyer spend metrics, and daily order volume snapshots."
        badge={<Badge variant="brand">Revenue Reporting</Badge>}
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
            Export Orders Report
          </Button>
        }
      />

      {/* ── Cockpit Sub-Navigation ── */}
      <AdminAnalyticsNav />

      {/* ── Top Metric Bento (4 KPIs) ── */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title="Gross Merchandise Value"
          value={fmtCurrency(gmv)}
          icon={<Icon name="currency_rupee" size="sm" />}
          description="Cumulative recorded order volume"
          variant="emerald"
          delay={0}
        />
        <KPICard
          title="Recorded Orders"
          value={kpis.total_orders.toLocaleString()}
          icon={<Icon name="shopping_bag" size="sm" />}
          description="Total platform orders tracked"
          variant="brand"
          delay={0.05}
        />
        <KPICard
          title="Average Order Value"
          value={fmtCurrency(aov)}
          icon={<Icon name="trending_up" size="sm" />}
          description="Mean GMV per recorded order"
          variant="info"
          delay={0.1}
        />
        <KPICard
          title="Spend per Registered Buyer"
          value={fmtCurrency(buyerLtv)}
          icon={<Icon name="people" size="sm" />}
          description="Cumulative GMV divided by buyers"
          variant="purple"
          delay={0.15}
        />
      </div>

      {/* ── Main Visualization: 30-Day Revenue Velocity ── */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25 }}
        className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6"
      >
        <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-4 mb-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Icon name="currency_rupee" size="md" className="text-primary shrink-0" />
              <h3 className="[font:var(--type-subtitle)] text-on-surface">
                30-Day Platform Revenue Velocity
              </h3>
            </div>
            <p className="[font:var(--type-caption)] text-on-surface-variant mt-1">
              Daily Gross Merchandise Value from recorded platform orders over the trailing window.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant [font:var(--type-caption)] self-start min-[600px]:self-auto shrink-0">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary shrink-0" />
            <span className="text-on-surface-variant">Peak Day:</span>
            <span className="font-medium text-on-surface tabular-nums">{fmtCurrency(peakRevenue)}</span>
          </div>
        </div>

        <div className="h-80 w-full min-w-0">
          {revenueTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={revenueTrend}
                margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="colorRevVelocity" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--color-outline-variant)"
                  strokeOpacity={0.5}
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  minTickGap={24}
                  tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                />
                <YAxis
                  width={44}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                  tickFormatter={(val: number) => `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                />
                <Tooltip
                  content={<AdminChartTooltip prefix="₹" />}
                  cursor={{ stroke: 'var(--color-primary)', strokeWidth: 1, strokeDasharray: '3 3' }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Daily GMV"
                  stroke="var(--color-primary)"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRevVelocity)"
                  isAnimationActive={!prefersReducedMotion}
                  activeDot={{ r: 6, fill: 'var(--color-primary)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center [font:var(--type-caption)] text-on-surface-variant">
              No revenue velocity snapshots recorded.
            </div>
          )}
        </div>

        <div className="mt-4 pt-4 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2 [font:var(--type-caption)] text-on-surface-variant tabular-nums">
          <span>
            Trailing 30-Day GMV: <strong className="font-medium text-on-surface">{fmtCurrency(trailing30Total)}</strong>
          </span>
          <span>
            Days with order activity: {activeDaysCount} of {revenueTrend.length}
          </span>
        </div>
      </motion.div>

      {/* ── Volume & Coverage Summary Bento ── */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-4">
        {summaryCards.map((card) => (
          <motion.div
            key={card.title}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, delay: card.delay }}
            className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-5 flex flex-col justify-between"
          >
            <div>
              <div
                className={`h-9 w-9 rounded-[var(--radius-chip)] border flex items-center justify-center mb-3 ${card.iconTone}`}
              >
                <Icon name={card.icon} size="sm" />
              </div>
              <h4 className="[font:var(--type-label)] text-on-surface mb-1">
                {card.title}
              </h4>
              <p className="[font:var(--type-caption)] text-on-surface-variant leading-relaxed">
                {card.body}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-outline-variant flex items-center justify-between [font:var(--type-caption)]">
              <span className="text-on-surface-variant">{card.footerLabel}</span>
              <span className={`font-medium ${card.footerClass}`}>{card.footerValue}</span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── Daily Revenue Breakdown Table ── */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, delay: 0.2 }}
        className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Icon name="currency_rupee" size="md" className="text-primary shrink-0" />
            <h3 className="[font:var(--type-subtitle)] text-on-surface">
              Daily Revenue Breakdown
            </h3>
          </div>
          <span className="[font:var(--type-caption)] font-medium text-on-surface-variant tabular-nums">
            Recent {Math.min(revenueTrend.length, 10)} Recorded Days
          </span>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-3 min-[600px]:px-[var(--space-4)] whitespace-nowrap">
                Date
              </TableHead>
              <TableHead className="px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                Daily GMV
              </TableHead>
              <TableHead className="hidden min-[600px]:table-cell px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                Share of 30d GMV
              </TableHead>
              <TableHead className="px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                Activity
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {revenueTrend.length > 0 ? (
              revenueTrend.slice(-10).reverse().map((row, idx) => {
                const dayRev = row.revenue || 0;
                const sharePct =
                  trailing30Total > 0 ? ((dayRev / trailing30Total) * 100).toFixed(1) : '0.0';

                return (
                  <TableRow key={idx}>
                    <TableCell className="px-3 min-[600px]:px-[var(--space-4)] [font:var(--type-label)] text-on-surface whitespace-nowrap">
                      <span>{row.date}</span>
                      <span className="min-[600px]:hidden block [font:var(--type-caption)] font-normal text-primary tabular-nums mt-0.5">
                        {sharePct}% of 30d
                      </span>
                    </TableCell>
                    <TableCell className="px-3 min-[600px]:px-[var(--space-4)] text-right [font:var(--type-label)] text-on-surface whitespace-nowrap tabular-nums">
                      {fmtCurrency(dayRev)}
                    </TableCell>
                    <TableCell className="hidden min-[600px]:table-cell px-3 min-[600px]:px-[var(--space-4)] text-right [font:var(--type-caption)] font-medium text-on-surface-variant whitespace-nowrap tabular-nums">
                      {sharePct}%
                    </TableCell>
                    <TableCell className="px-3 min-[600px]:px-[var(--space-4)] text-right whitespace-nowrap">
                      <Badge
                        variant={dayRev > 0 ? 'success' : 'outline'}
                        size="sm"
                      >
                        {dayRev > 0 ? 'Recorded' : 'No Orders'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="text-center py-8 text-on-surface-variant [font:var(--type-caption)]"
                >
                  No revenue breakdown entries available yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </motion.div>
    </div>
  );
};

export default RevenueAnalytics;
