import React, { useState, useEffect } from 'react';
import { useSEO } from '@/hooks';
import { useAuth } from '@/features/auth';
import { analyticsService, type FarmerAnalyticsData } from '@/features/farmer';
import {
  PageHeader,
  OrderStatusBadge,
  Badge,
  EmptyState,
  Icon,
} from '@/components/ui';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import type { OrderStatus } from '@/types';
import { cn } from '@/lib/utils/cn';

// Design tokens palette for charts
const CHART_PALETTE = [
  'var(--color-primary)',
  'var(--color-warning)',
  'var(--color-inverse-primary)',
  'var(--color-success)',
  'var(--color-error)',
  'var(--color-outline)',
];

type DateRange = '30d' | '90d' | '6m';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; name: string; color?: string }>;
  label?: string;
  prefix?: string;
  suffix?: string;
}

const CustomChartTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  label,
  prefix = '',
  suffix = '',
}) => {
  if (active && payload && payload.length) {
    const item = payload[0];
    const formattedVal =
      typeof item.value === 'number'
        ? item.value.toLocaleString('en-IN')
        : item.value;

    return (
      <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-3 shadow-e2 [font:var(--type-caption)]">
        <p className="font-medium text-on-surface-variant mb-1">{label}</p>
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-[var(--radius-full)] shrink-0"
            style={{ backgroundColor: item.color || 'var(--color-primary)' }}
          />
          <span className="font-medium text-on-surface tabular-nums">
            {prefix}
            {formattedVal}
            {suffix}
          </span>
          <span className="text-on-surface-variant lowercase">
            ({item.name})
          </span>
        </div>
      </div>
    );
  }
  return null;
};

export const Analytics: React.FC = () => {
  useSEO({
    title: 'Revenue & Sales Analytics | Farmket',
    description: 'Track your farm revenue, harvest order flow, produce demand, and customer feedback.',
  });

  const prefersReducedMotion = useReducedMotion();
  const { user } = useAuth();
  const [data, setData] = useState<FarmerAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>('6m');

  useEffect(() => {
    if (user?.user_type !== 'farmer') return;
    let isMounted = true;

    analyticsService
      .getFarmerAnalytics()
      .then((res) => {
        if (isMounted) setData(res);
      })
      .catch(() => {
        if (isMounted) toast.error('Failed to load farmer analytics');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  const fmtCurrency = (n: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(n);

  const fmtDate = (s: string) =>
    new Date(s).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  // Filter trend data according to date range tabs
  const rawRevenueTrend = data?.revenue_trend ?? [];
  const filteredRevenueTrend =
    dateRange === '30d'
      ? rawRevenueTrend.slice(-2)
      : dateRange === '90d'
      ? rawRevenueTrend.slice(-3)
      : rawRevenueTrend;

  const rawOrdersTrend = data?.orders_trend ?? [];
  const filteredOrdersTrend =
    dateRange === '30d'
      ? rawOrdersTrend.slice(-2)
      : dateRange === '90d'
      ? rawOrdersTrend.slice(-3)
      : rawOrdersTrend;

  const periodRevenueTotal = filteredRevenueTrend.reduce(
    (sum, pt) => sum + (pt.revenue || 0),
    0
  );
  const periodOrdersTotal = filteredOrdersTrend.reduce(
    (sum, pt) => sum + (pt.orders || 0),
    0
  );

  if (user?.user_type !== 'farmer') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <EmptyState
          icon={<Icon name="trending_up" size="md" className="h-10 w-10 text-on-surface-variant" />}
          title="Farmer Analytics Restricted"
          description="Revenue analytics, crop performance trends, and buyer order volume are exclusively available to registered farmer accounts."
          action={{
            label: 'Go to Dashboard',
            onClick: () => {
              window.location.href = '/dashboard';
            },
            variant: 'filled',
          }}
        />
      </div>
    );
  }

  const kpis = data?.kpis;
  const avgOrderValue =
    kpis && kpis.total_orders > 0
      ? Math.round(kpis.total_revenue / kpis.total_orders)
      : 0;

  return (
    <div className="w-full space-y-6 min-[600px]:space-y-8 pb-16">
      {/* ── 1. Standardized Header with PageHeader ── */}
      <PageHeader
        title="Revenue & Performance Analytics"
        badge={<Badge variant="brand">Farmer Analytics</Badge>}
        description="Monitor marketplace income, track seasonal harvest order volume, analyze buyer discovery, and evaluate product demand."
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full min-[600px]:w-auto min-[600px]:max-w-[300px] min-[600px]:justify-end min-[1200px]:max-w-none min-[1200px]:justify-start">
            {/* Date Range Selector */}
            <div
              role="tablist"
              aria-label="Analytics date range"
              className="inline-flex items-center bg-surface-container border border-outline-variant p-0.5 rounded-[var(--radius-chip)] gap-1"
            >
              {(
                [
                  { id: '30d', label: '30 Days' },
                  { id: '90d', label: '90 Days' },
                  { id: '6m', label: '6 Months' },
                ] as { id: DateRange; label: string }[]
              ).map((tab) => {
                const isSelected = dateRange === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setDateRange(tab.id)}
                    className={cn(
                      'state focus-ring touch-target min-h-[var(--size-chip-h)] px-3 rounded-[var(--radius-sm)] [font:var(--type-caption)] font-medium transition-colors cursor-pointer whitespace-nowrap',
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
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] [font:var(--type-label)] state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <Icon name="layers" size="sm" />
              <span>My Products</span>
            </Link>

            <Link
              to="/dashboard/products/new"
              className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] gap-[var(--space-2)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] state focus-ring touch-target whitespace-nowrap transition-colors"
            >
              <Icon name="add_circle" size="sm" />
              <span>Add Produce</span>
            </Link>
          </div>
        }
      />

      {/* ── 2. Tactile Performance Metric Cards (6 KPI Bento) ── */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-6 gap-4">
        {/* KPI 1: Gross Revenue */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.04 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 hover:border-outline transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Total Revenue
            </span>
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Icon name="currency_rupee" size="sm" />
            </div>
          </div>
          {loading ? (
            <div className="h-7 w-24 skeleton-pulse rounded-[var(--radius-xs)] bg-surface-container mb-1" />
          ) : (
            <p className="[font:var(--type-title)] font-medium text-on-surface tabular-nums mb-1">
              {fmtCurrency(kpis?.total_revenue ?? 0)}
            </p>
          )}
          <p className="[font:var(--type-caption)] text-on-surface-variant flex items-center gap-1">
            <Icon name="north_east" size="sm" className="text-primary shrink-0" />
            Delivered orders
          </p>
        </motion.div>

        {/* KPI 2: Total Orders */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.08 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 hover:border-outline transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Total Orders
            </span>
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <Icon name="shopping_bag" size="sm" />
            </div>
          </div>
          {loading ? (
            <div className="h-7 w-16 skeleton-pulse rounded-[var(--radius-xs)] bg-surface-container mb-1" />
          ) : (
            <p className="[font:var(--type-title)] font-medium text-on-surface tabular-nums mb-1">
              {kpis?.total_orders ?? 0}
            </p>
          )}
          <p className="[font:var(--type-caption)] font-medium text-primary flex items-center gap-1 tabular-nums">
            <Icon name="schedule" size="sm" className="shrink-0" />
            {kpis?.pending_orders ?? 0} pending fulfillment
          </p>
        </motion.div>

        {/* KPI 3: Avg. Order Value */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.12 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 hover:border-outline transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Avg. Order Value
            </span>
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Icon name="trending_up" size="sm" />
            </div>
          </div>
          {loading ? (
            <div className="h-7 w-20 skeleton-pulse rounded-[var(--radius-xs)] bg-surface-container mb-1" />
          ) : (
            <p className="[font:var(--type-title)] font-medium text-on-surface tabular-nums mb-1">
              {fmtCurrency(avgOrderValue)}
            </p>
          )}
          <p className="[font:var(--type-caption)] text-on-surface-variant">
            Per fulfilled basket
          </p>
        </motion.div>

        {/* KPI 4: Produce Catalog */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.16 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 hover:border-outline transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Produce Listed
            </span>
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-warning-container text-warning flex items-center justify-center shrink-0">
              <Icon name="inventory_2" size="sm" />
            </div>
          </div>
          {loading ? (
            <div className="h-7 w-16 skeleton-pulse rounded-[var(--radius-xs)] bg-surface-container mb-1" />
          ) : (
            <p className="[font:var(--type-title)] font-medium text-on-surface tabular-nums mb-1">
              {kpis?.total_products ?? 0}
            </p>
          )}
          <p className="[font:var(--type-caption)] font-medium text-success flex items-center gap-1.5 tabular-nums">
            <span className="h-1.5 w-1.5 rounded-[var(--radius-full)] bg-success shrink-0" />
            {kpis?.active_products ?? 0} live in market
          </p>
        </motion.div>

        {/* KPI 5: Storefront Rating */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.2 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 hover:border-outline transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Farmer Rating
            </span>
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-warning-container text-warning flex items-center justify-center shrink-0">
              <Icon name="star" filled size="sm" />
            </div>
          </div>
          {loading ? (
            <div className="h-7 w-16 skeleton-pulse rounded-[var(--radius-xs)] bg-surface-container mb-1" />
          ) : (
            <p className="[font:var(--type-title)] font-medium text-on-surface tabular-nums mb-1">
              {kpis?.avg_rating ? `${kpis.avg_rating} ★` : '—'}
            </p>
          )}
          <p className="[font:var(--type-caption)] text-on-surface-variant tabular-nums">
            {kpis?.total_reviews ?? 0} verified reviews
          </p>
        </motion.div>

        {/* KPI 6: Buyer Views */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.24 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 hover:border-outline transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Buyer Traffic
            </span>
            <div className="h-9 w-9 rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <Icon name="visibility" size="sm" />
            </div>
          </div>
          {loading ? (
            <div className="h-7 w-16 skeleton-pulse rounded-[var(--radius-xs)] bg-surface-container mb-1" />
          ) : (
            <p className="[font:var(--type-title)] font-medium text-on-surface tabular-nums mb-1">
              {(kpis?.total_views ?? 0).toLocaleString('en-IN')}
            </p>
          )}
          <p className="[font:var(--type-caption)] text-on-surface-variant">
            Produce impressions
          </p>
        </motion.div>
      </div>

      {/* ── 3. Charts Row 1: Revenue Area Chart & Category Distribution Donut ── */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-6">
        {/* Revenue Trend Area Chart */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.15 }}
          className="min-[840px]:col-span-2 rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-6 flex flex-col justify-between"
        >
          <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-3 mb-6">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="[font:var(--type-subtitle)] text-on-surface">Revenue Trend</h3>
                <Badge variant="brand" size="sm">
                  {dateRange === '30d'
                    ? '30 Days'
                    : dateRange === '90d'
                    ? '90 Days'
                    : '6 Months'}
                </Badge>
              </div>
              <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
                Earnings generated from delivered marketplace orders.
              </p>
            </div>

            <div className="min-[600px]:text-right">
              <span className="[font:var(--type-caption)] text-on-surface-variant">Period Revenue:</span>
              <p className="[font:var(--type-title)] font-medium text-on-surface tabular-nums">
                {fmtCurrency(periodRevenueTotal)}
              </p>
            </div>
          </div>

          <div className="w-full h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={filteredRevenueTrend} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="farmketRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-outline-variant)"
                  strokeOpacity={0.5}
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                  tickMargin={8}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  width={44}
                  tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                  tickMargin={8}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) => `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                />
                <Tooltip content={<CustomChartTooltip prefix="₹" />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="var(--color-primary)"
                  strokeWidth={2.5}
                  fill="url(#farmketRevenueGrad)"
                  isAnimationActive={!prefersReducedMotion}
                  activeDot={{ r: 6, fill: 'var(--color-primary)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Category Distribution Donut Chart */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.2 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-6 flex flex-col"
        >
          <div className="mb-4">
            <h3 className="[font:var(--type-subtitle)] text-on-surface">Produce Classification</h3>
            <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
              Catalog distribution across product categories.
            </p>
          </div>

          {(data?.category_distribution?.length ?? 0) > 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center">
              <div className="w-full h-56 relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data!.category_distribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={88}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                      cornerRadius={6}
                      isAnimationActive={!prefersReducedMotion}
                    >
                      {data!.category_distribution.map((_, index) => (
                        <Cell
                          key={`cat-cell-${index}`}
                          fill={CHART_PALETTE[index % CHART_PALETTE.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomChartTooltip suffix=" items" />} />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center metric */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="[font:var(--type-headline)] font-medium text-on-surface tabular-nums">
                    {data?.category_distribution.reduce((acc, c) => acc + c.value, 0)}
                  </span>
                  <span className="[font:var(--type-caption)] uppercase font-medium text-on-surface-variant">
                    Total Items
                  </span>
                </div>
              </div>

              {/* Custom Legend Chips */}
              <div className="w-full flex flex-wrap gap-2 pt-2 justify-center">
                {data!.category_distribution.map((cat, idx) => (
                  <div
                    key={cat.name}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant [font:var(--type-caption)]"
                  >
                    <span
                      className="h-2 w-2 rounded-[var(--radius-full)] shrink-0"
                      style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                    />
                    <span className="font-medium text-on-surface">{cat.name}</span>
                    <span className="text-on-surface-variant tabular-nums">({cat.value})</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center [font:var(--type-caption)] font-medium text-on-surface-variant">
              {loading ? 'Loading categories…' : 'No categorized produce'}
            </div>
          )}
        </motion.div>
      </div>

      {/* ── 4. Charts Row 2: Monthly Orders Trend & Top Produce by Views ── */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-6">
        {/* Orders Trend Line Chart */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.25 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-6 flex flex-col justify-between"
        >
          <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="[font:var(--type-subtitle)] text-on-surface">Order Volume Velocity</h3>
              <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
                Number of completed and incoming orders placed over time.
              </p>
            </div>
            <div className="min-[600px]:text-right shrink-0">
              <span className="[font:var(--type-caption)] text-on-surface-variant">Period Orders:</span>
              <p className="[font:var(--type-title)] font-medium text-on-surface tabular-nums">
                {periodOrdersTotal}
              </p>
            </div>
          </div>

          <div className="w-full h-64 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredOrdersTrend} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-outline-variant)"
                  strokeOpacity={0.5}
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                  tickMargin={8}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  width={32}
                  tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                  tickMargin={8}
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomChartTooltip suffix=" orders" />} />
                <Line
                  type="monotone"
                  dataKey="orders"
                  name="Orders"
                  stroke="var(--color-warning)"
                  strokeWidth={2.5}
                  isAnimationActive={!prefersReducedMotion}
                  dot={{ r: 4, fill: 'var(--color-warning)', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: 'var(--color-warning)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Top Produce by Views Bar Chart */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.3 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-6 flex flex-col justify-between"
        >
          <div className="mb-4">
            <h3 className="[font:var(--type-subtitle)] text-on-surface">Top Produce by Buyer Views</h3>
            <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
              Most visited harvest listings in your marketplace catalog.
            </p>
          </div>

          {(data?.top_products?.length ?? 0) > 0 ? (
            <div className="w-full h-64 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data!.top_products}
                  barSize={28}
                  margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-outline-variant)"
                    strokeOpacity={0.5}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                    tickMargin={8}
                    tickFormatter={(v: string) => (v.length > 8 ? `${v.slice(0, 8)}…` : v)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    width={40}
                    tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                    tickMargin={8}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<CustomChartTooltip suffix=" views" />} />
                  <Bar
                    dataKey="views"
                    name="Views"
                    fill="var(--color-primary)"
                    isAnimationActive={!prefersReducedMotion}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center [font:var(--type-caption)] font-medium text-on-surface-variant">
              {loading ? 'Loading produce metrics…' : 'No view impressions recorded'}
            </div>
          )}
        </motion.div>
      </div>

      {/* ── 5. Top Products Performance Table ── */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.35 }}
        className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden"
      >
        <div className="px-4 min-[600px]:px-6 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="[font:var(--type-subtitle)] text-on-surface">Top-Performing Produce</h3>
            <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
              Direct inventory snapshot of your highest-demand farm items.
            </p>
          </div>
          <Link
            to="/dashboard/products"
            className="focus-ring rounded-[var(--radius-xs)] [font:var(--type-caption)] font-medium text-primary hover:underline inline-flex items-center gap-1"
          >
            Manage Inventory <Icon name="north_east" size="sm" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full [font:var(--type-body)]">
            <thead>
              <tr className="bg-surface-container text-left border-b border-outline-variant">
                <th className="px-4 min-[840px]:px-6 py-3 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                  Produce Item
                </th>
                <th className="px-4 min-[840px]:px-6 py-3 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap text-right min-[600px]:text-left">
                  Price / Unit
                </th>
                <th className="hidden min-[600px]:table-cell px-4 min-[840px]:px-6 py-3 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                  Available Stock
                </th>
                <th className="hidden min-[840px]:table-cell px-4 min-[840px]:px-6 py-3 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                  Buyer Views
                </th>
                <th className="hidden min-[600px]:table-cell px-4 min-[840px]:px-6 py-3 [font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider whitespace-nowrap">
                  Marketplace Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {loading ? (
                [1, 2, 3].map((i) => (
                  <tr key={i}>
                    {[
                      'px-4 min-[840px]:px-6 py-4',
                      'px-4 min-[840px]:px-6 py-4',
                      'hidden min-[600px]:table-cell px-4 min-[840px]:px-6 py-4',
                      'hidden min-[840px]:table-cell px-4 min-[840px]:px-6 py-4',
                      'hidden min-[600px]:table-cell px-4 min-[840px]:px-6 py-4',
                    ].map((cellClass, j) => (
                      <td key={j} className={cellClass}>
                        <div className="h-4 skeleton-pulse rounded-[var(--radius-xs)] bg-surface-container" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : (data?.top_products?.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Icon name="inventory_2" size="md" className="h-8 w-8 text-on-surface-variant mx-auto mb-2" />
                    <p className="[font:var(--type-label)] text-on-surface mb-1">
                      No produce cataloged yet
                    </p>
                    <p className="[font:var(--type-caption)] text-on-surface-variant mb-4">
                      List your fresh harvest to start gathering views and buyer inquiries.
                    </p>
                    <Link
                      to="/dashboard/products/new"
                      className="relative inline-flex items-center justify-center min-h-[var(--size-control-h)] min-w-[64px] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary [font:var(--type-label)] state focus-ring touch-target whitespace-nowrap transition-colors"
                    >
                      Add Your First Produce
                    </Link>
                  </td>
                </tr>
              ) : (
                data!.top_products.map((p, i) => {
                  const isLow = p.stock_quantity > 0 && p.stock_quantity <= 10;
                  const isOut = p.stock_quantity === 0;
                  const stockBadge = isOut ? (
                    <Badge variant="danger" size="sm">
                      Out of Stock
                    </Badge>
                  ) : isLow ? (
                    <Badge variant="warning" size="sm">
                      Low: {p.stock_quantity}
                    </Badge>
                  ) : (
                    <Badge variant="success" size="sm">
                      {p.stock_quantity} In Stock
                    </Badge>
                  );

                  return (
                    <tr
                      key={i}
                      className="hover:bg-state-hover transition-colors group"
                    >
                      <td className="px-4 min-[840px]:px-6 py-4 [font:var(--type-label)] text-on-surface min-w-0">
                        <p className="truncate max-w-[200px] min-[600px]:max-w-[240px]">{p.name}</p>
                        <div className="min-[600px]:hidden mt-1.5 flex flex-wrap items-center gap-2">
                          {stockBadge}
                          <span className="inline-flex items-center gap-1 [font:var(--type-caption)] text-on-surface-variant tabular-nums">
                            <Icon name="visibility" size="sm" className="text-on-surface-variant shrink-0" />
                            {p.views.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 min-[840px]:px-6 py-4 [font:var(--type-label)] text-on-surface whitespace-nowrap tabular-nums text-right min-[600px]:text-left align-top min-[600px]:align-middle">
                        ₹{parseFloat(p.price).toLocaleString('en-IN')}
                      </td>
                      <td className="hidden min-[600px]:table-cell px-4 min-[840px]:px-6 py-4 whitespace-nowrap">
                        {stockBadge}
                      </td>
                      <td className="hidden min-[840px]:table-cell px-4 min-[840px]:px-6 py-4 text-on-surface-variant whitespace-nowrap">
                        <div className="flex items-center gap-1.5 [font:var(--type-caption)] font-medium tabular-nums">
                          <Icon name="visibility" size="sm" className="text-on-surface-variant shrink-0" />
                          <span>{p.views.toLocaleString('en-IN')}</span>
                        </div>
                      </td>
                      <td className="hidden min-[600px]:table-cell px-4 min-[840px]:px-6 py-4 whitespace-nowrap">
                        <Badge variant={p.is_available ? 'success' : 'default'} size="sm">
                          {p.is_available ? 'Active in Market' : 'Hidden'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* ── 6. Recent Orders Fulfillment Feed ── */}
      {(data?.recent_orders?.length ?? 0) > 0 && (
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.4 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant overflow-hidden"
        >
          <div className="px-4 min-[600px]:px-6 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="[font:var(--type-subtitle)] text-on-surface">Recent Marketplace Orders</h3>
              <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
                Latest transactions and fulfillment orders awaiting or completed.
              </p>
            </div>
            <Link
              to="/farmer/orders"
              className="focus-ring rounded-[var(--radius-xs)] [font:var(--type-caption)] font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              View Order Pipeline <Icon name="north_east" size="sm" />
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
                    <p className="[font:var(--type-label)] text-on-surface group-hover:text-primary transition-colors">
                      {order.order_number}
                    </p>
                    <span className="[font:var(--type-caption)] text-on-surface-variant tabular-nums">
                      #{order.id}
                    </span>
                  </div>
                  <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
                    Placed on {fmtDate(order.created_at)}
                  </p>
                </div>

                <div className="flex items-center justify-between min-[600px]:justify-end gap-4">
                  <OrderStatusBadge status={order.status as OrderStatus} />
                  <span className="[font:var(--type-label)] font-medium text-on-surface min-w-[6rem] text-right tabular-nums">
                    {fmtCurrency(parseFloat(order.total_amount))}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Analytics;
