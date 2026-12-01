import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  type IconName,
} from '@/components/ui';
import { KPICard, AdminAnalyticsNav, AdminChartTooltip } from '../components';
import {
  adminAnalyticsService,
  type AdminExecutiveData,
} from '../services/adminAnalyticsService';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'framer-motion';

const SUITE_MODULES: Array<{
  to: string;
  icon: IconName;
  iconTone: string;
  title: string;
  description: string;
  cta: string;
}> = [
  {
    to: '/dashboard/admin/users',
    icon: 'people',
    iconTone: 'bg-secondary-container border-outline-variant text-on-secondary-container',
    title: 'User Analytics',
    description:
      'Monthly farmer vs buyer growth ratios, account verification status, and acquisition trends.',
    cta: 'View User Cohorts',
  },
  {
    to: '/dashboard/admin/marketplace',
    icon: 'shopping_bag',
    iconTone: 'bg-warning-container border-warning/20 text-warning',
    title: 'Marketplace Analytics',
    description:
      'Order fulfillment pipelines, category demand share, and transaction status distribution.',
    cta: 'View Order Pipelines',
  },
  {
    to: '/dashboard/admin/crops',
    icon: 'eco',
    iconTone: 'bg-primary-container border-primary/20 text-on-primary-container',
    title: 'Crop Analytics',
    description:
      'Upcoming regional harvests, top cultivated crops, and forward pre-booking volume tracking.',
    cta: 'View Harvest Pipelines',
  },
  {
    to: '/dashboard/admin/revenue',
    icon: 'trending_up',
    iconTone: 'bg-surface-container border-outline-variant text-primary',
    title: 'Revenue Analytics',
    description:
      'Platform financial health, GMV velocity, fee collection, and monthly monetary reports.',
    cta: 'View Financial Reports',
  },
];

export const AdminDashboard: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<AdminExecutiveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingType, setExportingType] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    adminAnalyticsService
      .getExecutiveOverview()
      .then((response) => {
        if (isMounted) setData(response);
      })
      .catch((error) => {
        console.error('Failed to fetch admin analytics:', error);
        if (isMounted) toast.error('Failed to load dashboard data');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleExport = async (type: string) => {
    setExportingType(type);
    try {
      await adminAnalyticsService.exportReport(type);
      toast.success(`${type.toUpperCase()} report exported successfully`);
    } catch {
      toast.error(`Failed to export ${type} report`);
    } finally {
      setExportingType(null);
    }
  };

  const fmtCurrency = (n: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(n);

  if (loading || !data) {
    return <PageSkeleton />;
  }

  const kpis = data.kpis;

  return (
    <div className="w-full space-y-6 min-[600px]:space-y-8 pb-16">
      {/* ── 1. Standardized Header with PageHeader ── */}
      <PageHeader
        title="Executive Overview"
        badge={<Badge variant="brand">Platform Administration</Badge>}
        description="Comprehensive visibility across marketplace gross merchandise value, user acquisition velocity, and agricultural trade volume."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport('users')}
              isLoading={exportingType === 'users'}
              disabled={exportingType !== null}
            >
              <Icon name="download" size="sm" />
              <span>Export Users</span>
            </Button>
            <Button
              variant="filled"
              size="sm"
              onClick={() => handleExport('orders')}
              isLoading={exportingType === 'orders'}
              disabled={exportingType !== null}
            >
              <Icon name="download" size="sm" />
              <span>Export Orders</span>
            </Button>
          </div>
        }
      />

      {/* ── Cockpit Sub-Navigation ── */}
      <AdminAnalyticsNav />

      {/* ── 2. Tactile Executive KPI Bento (6 Cards) ── */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-4">
        <KPICard
          title="Gross Revenue"
          value={fmtCurrency(kpis.total_revenue)}
          icon={<Icon name="currency_rupee" size="sm" />}
          description="Delivered GMV"
          variant="brand"
          delay={0}
        />
        <KPICard
          title="Active Users"
          value={kpis.active_users.toLocaleString('en-IN')}
          icon={<Icon name="bar_chart" size="sm" />}
          description="Past 7 days active"
          variant="info"
          delay={0.05}
        />
        <KPICard
          title="Total Farmers"
          value={kpis.total_farmers.toLocaleString('en-IN')}
          icon={<Icon name="eco" size="sm" />}
          deltaLabel={`+${kpis.new_farmers_month} this mo`}
          description="Verified producers"
          variant="emerald"
          delay={0.1}
        />
        <KPICard
          title="Total Buyers"
          value={kpis.total_buyers.toLocaleString('en-IN')}
          icon={<Icon name="people" size="sm" />}
          deltaLabel={`+${kpis.new_buyers_month} this mo`}
          description="Direct consumers"
          variant="purple"
          delay={0.15}
        />
        <KPICard
          title="Lifetime Orders"
          value={kpis.total_orders.toLocaleString('en-IN')}
          icon={<Icon name="shopping_bag" size="sm" />}
          description="Processed orders"
          variant="warning"
          delay={0.2}
        />
        <KPICard
          title="Active Produce"
          value={kpis.total_products.toLocaleString('en-IN')}
          icon={<Icon name="inventory_2" size="sm" />}
          deltaLabel={`+${kpis.new_products_month} this mo`}
          description="Market listings"
          variant="brand"
          delay={0.25}
        />
      </div>

      {/* ── 3. Visual Charts Grid (Revenue Velocity & User Growth) ── */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-4 min-[600px]:gap-6">
        {/* Revenue Velocity Chart */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.12 }}
          className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6 flex flex-col justify-between min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div className="min-w-0">
              <h3 className="[font:var(--type-subtitle)] text-on-surface">Revenue Velocity</h3>
              <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
                Daily marketplace sales over the last 30 days.
              </p>
            </div>
            <Badge variant="brand" size="sm">
              30 Days Snapshot
            </Badge>
          </div>

          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenue_trend} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="adminRevenueGrad" x1="0" y1="0" x2="0" y2="1">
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
                <Tooltip content={<AdminChartTooltip prefix="₹" />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="var(--color-primary)"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#adminRevenueGrad)"
                  isAnimationActive={!prefersReducedMotion}
                  activeDot={{ r: 6, fill: 'var(--color-primary)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* User Acquisition Chart */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.16 }}
          className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6 flex flex-col justify-between min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div className="min-w-0">
              <h3 className="[font:var(--type-subtitle)] text-on-surface">
                User Acquisition Trajectory
              </h3>
              <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
                Farmer and buyer registration curves over time.
              </p>
            </div>
            <div className="flex items-center gap-3 [font:var(--type-caption)] shrink-0">
              <span className="flex items-center gap-1.5 font-medium text-on-surface">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary" /> Farmers
              </span>
              <span className="flex items-center gap-1.5 font-medium text-on-surface">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-warning" /> Buyers
              </span>
            </div>
          </div>

          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.user_trend} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id="adminFarmersGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="adminBuyersGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-warning)" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="var(--color-warning)" stopOpacity={0.0} />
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
                  width={36}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  allowDecimals={false}
                  tick={{ style: { font: 'var(--type-caption)' }, fill: 'var(--color-on-surface-variant)' }}
                />
                <Tooltip content={<AdminChartTooltip suffix=" users" />} />
                <Area
                  type="monotone"
                  dataKey="farmers"
                  name="Farmers"
                  stroke="var(--color-primary)"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#adminFarmersGrad)"
                  isAnimationActive={!prefersReducedMotion}
                  activeDot={{ r: 5, fill: 'var(--color-primary)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="buyers"
                  name="Buyers"
                  stroke="var(--color-warning)"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#adminBuyersGrad)"
                  isAnimationActive={!prefersReducedMotion}
                  activeDot={{ r: 5, fill: 'var(--color-warning)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* ── 4. Specialized Analytics Navigation Bento Hub ── */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="[font:var(--type-subtitle)] text-on-surface">
              Specialized Analytics Suites
            </h3>
            <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5">
              Deep-dive metrics across platform domains.
            </p>
          </div>
          <Badge variant="outline" size="sm">
            4 Dedicated Modules
          </Badge>
        </div>

        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
          {SUITE_MODULES.map((mod) => (
            <Link
              key={mod.to}
              to={mod.to}
              className="state focus-ring group rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 min-[600px]:p-5 hover:border-primary transition-colors flex flex-col justify-between"
            >
              <div>
                <div
                  className={`h-10 w-10 rounded-[var(--radius-chip)] border flex items-center justify-center mb-3 group-hover:scale-105 transition-transform duration-[var(--motion-fast)] ${mod.iconTone}`}
                >
                  <Icon name={mod.icon} size="md" />
                </div>
                <h4 className="[font:var(--type-label)] text-on-surface mb-1 group-hover:text-primary transition-colors">
                  {mod.title}
                </h4>
                <p className="[font:var(--type-caption)] text-on-surface-variant leading-relaxed">
                  {mod.description}
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-outline-variant flex items-center justify-between [font:var(--type-caption)] font-medium text-primary">
                <span>{mod.cta}</span>
                <Icon
                  name="arrow_forward"
                  size="sm"
                  className="transition-transform duration-[var(--motion-fast)] group-hover:translate-x-1"
                />
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ── 5. Platform Integrity Banner ── */}
      <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-4 flex flex-col min-[600px]:flex-row items-start min-[600px]:items-center justify-between gap-3 [font:var(--type-caption)] text-on-surface-variant">
        <div className="flex items-center gap-2">
          <Icon name="verified_user" size="sm" className="text-primary shrink-0" />
          <span>
            Executive metrics are synced with real-time PostgreSQL database snapshots every 24 hours.
          </span>
        </div>
        <span className="[font:var(--type-caption)] font-mono text-on-surface-variant shrink-0">
          Platform Version 2.0 • Fresh Harvest
        </span>
      </div>
    </div>
  );
};

export default AdminDashboard;
