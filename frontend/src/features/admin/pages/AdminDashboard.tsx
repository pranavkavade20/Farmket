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
  ErrorState,
  PageHeader,
  PageSkeleton,
  WorkspacePage,
  WorkspaceState,
  type AppIconName,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { extractApiErrorMessage, formatCurrencyINR, formatNumber } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import {
  adminAnalyticsService,
  type AdminExecutiveData,
} from '../services/adminAnalyticsService';
import { toast } from 'sonner';

const SUITE_MODULES: Array<{
  to: string;
  icon: AppIconName;
  iconTone: string;
  title: string;
  description: string;
  cta: string;
}> = [
  {
    to: '/dashboard/admin/users',
    icon: 'users',
    iconTone: 'bg-secondary-container border-outline-variant text-on-secondary-container',
    title: 'User Analytics',
    description:
      'Monthly farmer vs buyer growth ratios, account activity metrics, and acquisition trends.',
    cta: 'View User Cohorts',
  },
  {
    to: '/dashboard/admin/marketplace',
    icon: 'bag',
    iconTone: 'bg-warning-container border-warning/20 text-warning',
    title: 'Marketplace Analytics',
    description:
      'Order fulfillment pipelines, category demand share, and transaction status distribution.',
    cta: 'View Order Pipelines',
  },
  {
    to: '/dashboard/admin/crops',
    icon: 'leaf',
    iconTone: 'bg-primary-container border-primary/20 text-on-primary-container',
    title: 'Crop Analytics',
    description:
      'Upcoming regional harvests, top cultivated crops, and pre-booking readiness tracking.',
    cta: 'View Harvest Pipelines',
  },
  {
    to: '/dashboard/admin/revenue',
    icon: 'trending-up',
    iconTone: 'bg-surface-container border-outline-variant text-primary',
    title: 'Revenue Analytics',
    description:
      'Platform GMV velocity, average order value benchmarks, and daily gross revenue reports.',
    cta: 'View Financial Reports',
  },
];

interface ExecutiveFetchState {
  settledKey: string;
  data: AdminExecutiveData | null;
  error: string | null;
}

export const AdminDashboard: React.FC = () => {
  useSEO({
    title: 'Executive Overview',
    description: 'Monitor marketplace GMV, user growth trends, and trade volume across Farmket.',
  });

  const prefersReducedMotion = useReducedMotion() ?? false;
  const [reloadTick, setReloadTick] = useState(0);
  const [exportingType, setExportingType] = useState<string | null>(null);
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
          error: extractApiErrorMessage(error, 'Failed to load executive overview.'),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const handleExport = async (type: string) => {
    setExportingType(type);
    try {
      await adminAnalyticsService.exportReport(type);
      toast.success(`${type.toUpperCase()} report exported`);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, `Failed to export ${type} report.`));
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
            title="Could not load executive overview"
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
        title="Executive Overview"
        badge={<Badge variant="brand">Platform Administration</Badge>}
        description="Comprehensive visibility across marketplace gross merchandise value, user acquisition velocity, and agricultural trade volume."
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
              Export Users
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
              Export Orders
            </Button>
          </div>
        }
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Executive KPI Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[840px]:grid-cols-3 gap-4">
        <KPICard
          title="Collected Revenue"
          value={formatCurrencyINR(kpis.collected_revenue ?? kpis.total_revenue)}
          icon={<AppIcon name="rupee" size="md" />}
          description={`Gross ${formatCurrencyINR(kpis.gross_order_value ?? 0)} · Refunded ${formatCurrencyINR(kpis.refunded_amount ?? 0)}`}
          variant="brand"
          delay={0}
        />
        <KPICard
          title="Active Users"
          value={formatNumber(kpis.active_users, 0)}
          icon={<AppIcon name="chart-bar" size="md" />}
          description="Past 7 days active"
          variant="info"
          delay={0.05}
        />
        <KPICard
          title="Total Farmers"
          value={formatNumber(kpis.total_farmers, 0)}
          icon={<AppIcon name="leaf" size="md" />}
          deltaLabel={`+${kpis.new_farmers_month} this mo`}
          description="Registered producers"
          variant="emerald"
          delay={0.1}
        />
        <KPICard
          title="Total Buyers"
          value={formatNumber(kpis.total_buyers, 0)}
          icon={<AppIcon name="users" size="md" />}
          deltaLabel={`+${kpis.new_buyers_month} this mo`}
          description="Direct consumers"
          variant="purple"
          delay={0.15}
        />
        <KPICard
          title="Lifetime Orders"
          value={formatNumber(kpis.total_orders, 0)}
          icon={<AppIcon name="bag" size="md" />}
          description="Processed orders"
          variant="warning"
          delay={0.2}
        />
        <KPICard
          title="Active Produce"
          value={formatNumber(kpis.total_products, 0)}
          icon={<AppIcon name="package" size="md" />}
          deltaLabel={`+${kpis.new_products_month} this mo`}
          description="Market listings"
          variant="brand"
          delay={0.25}
        />
      </div>

      {/* 3. Charts Row: Revenue Velocity & User Acquisition */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-4 min-[600px]:gap-6">
        <ChartCard
          icon="trending-up"
          title="Revenue Velocity"
          description="Daily marketplace sales over the last 30 days."
          loading={loading}
          isEmpty={data.revenue_trend.length === 0}
          emptyMessage="No sales recorded in this 30-day window."
          headerAction={
            <Badge variant="brand" size="sm">
              30 Days Snapshot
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
                content={<ChartTooltip valueFormatter={(val) => formatCurrencyINR(val)} />}
                cursor={CHART_LINE_CURSOR}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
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
          title="User Acquisition Trajectory"
          description="Farmer and buyer registration curves over time."
          loading={loading}
          isEmpty={data.user_trend.length === 0}
          emptyMessage="No registration curves recorded yet."
          headerAction={
            <div className="flex items-center gap-3 type-caption">
              <span className="inline-flex items-center gap-1.5 font-medium text-on-surface">
                <ChartSwatch color={CHART_SERIES_COLORS[0]} /> Farmers
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-on-surface">
                <ChartSwatch color={CHART_SERIES_COLORS[2]} /> Buyers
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
                content={<ChartTooltip suffix=" users" />}
                cursor={CHART_LINE_CURSOR}
              />
              <Area
                type="monotone"
                dataKey="farmers"
                name="Farmers"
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
                name="Buyers"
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

      {/* 4. Specialized Analytics Suites Hub */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="type-subtitle text-on-surface">Specialized Analytics Suites</h3>
            <p className="type-caption text-on-surface-variant mt-0.5">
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
                  className={`h-10 w-10 rounded-[var(--radius-chip)] border flex items-center justify-center mb-3 transition-standard ${mod.iconTone}`}
                >
                  <AppIcon name={mod.icon} size="nav" />
                </div>
                <h4 className="type-label text-on-surface mb-1 group-hover:text-primary transition-colors">
                  {mod.title}
                </h4>
                <p className="type-caption text-on-surface-variant leading-relaxed">
                  {mod.description}
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-outline-variant flex items-center justify-between type-caption font-medium text-primary">
                <span>{mod.cta}</span>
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
          <span>Aggregated directly from marketplace database order and account records.</span>
        </div>
        <span className="type-caption font-mono text-on-surface-variant shrink-0">
          Farmket Executive Analytics
        </span>
      </div>
    </WorkspacePage>
  );
};

export default AdminDashboard;
