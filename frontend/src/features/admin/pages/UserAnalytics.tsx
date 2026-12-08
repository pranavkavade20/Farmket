import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from 'framer-motion';
import {
  CHART_AXIS_TICK_STYLE,
  CHART_BAR_CURSOR,
  CHART_GRID_PROPS,
  CHART_LEGEND_STYLE,
  CHART_SERIES_COLORS,
  ChartCard,
  ChartSwatch,
  ChartTooltip,
  KPICard,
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
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { cn, extractApiErrorMessage, formatNumber } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import {
  adminAnalyticsService,
  type AdminUserData,
  type UserGrowthData,
} from '../services/adminAnalyticsService';
import { computeUserCohortSummary } from '../utils/adminAnalyticsHelpers';
import { toast } from 'sonner';

interface UserFetchState {
  settledKey: string;
  data: AdminUserData | null;
  error: string | null;
}

interface CohortRow extends UserGrowthData {
  id: string;
}

const PIE_COLORS = [CHART_SERIES_COLORS[0], CHART_SERIES_COLORS[2]];

export const UserAnalytics: React.FC = () => {
  useSEO({
    title: 'User Growth & Demographics',
    description: 'Monitor farmer onboarding, buyer acquisition velocity, and cohort ratios.',
  });

  const prefersReducedMotion = useReducedMotion() ?? false;
  const [reloadTick, setReloadTick] = useState(0);
  const [chartMode, setChartMode] = useState<'grouped' | 'stacked'>('grouped');
  const [exporting, setExporting] = useState(false);
  const [fetchState, setFetchState] = useState<UserFetchState>({
    settledKey: '',
    data: null,
    error: null,
  });

  const requestKey = `users|${reloadTick}`;
  const loading = fetchState.settledKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    adminAnalyticsService
      .getUserAnalytics()
      .then((res) => {
        if (cancelled) return;
        setFetchState({ settledKey: requestKey, data: res, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          error: extractApiErrorMessage(error, 'Failed to load user analytics data.'),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await adminAnalyticsService.exportReport('users');
      toast.success('User database report exported');
    } catch (error) {
      toast.error(extractApiErrorMessage(error, 'Failed to export user report.'));
    } finally {
      setExporting(false);
    }
  };

  const data = fetchState.data;
  const cohortRows = useMemo<CohortRow[]>(
    () => (data?.user_growth || []).map((row, idx) => ({ ...row, id: `${row.month}-${idx}` })),
    [data?.user_growth]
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
            title="Could not load user analytics"
            description={fetchState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            retrying={loading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const summary = computeUserCohortSummary(data);

  const userDistributionData = [
    { name: 'Farmers', value: summary.totalFarmers },
    { name: 'Buyers', value: summary.totalBuyers },
  ];

  const roleSummary = [
    {
      label: 'Farmers',
      subtitle: 'Agricultural producers',
      count: summary.totalFarmers,
      color: PIE_COLORS[0],
      pctClass: 'text-primary',
    },
    {
      label: 'Buyers',
      subtitle: 'Consumers & commercial buyers',
      count: summary.totalBuyers,
      color: PIE_COLORS[1],
      pctClass: 'text-warning',
    },
  ];

  const columns: ColumnDef<CohortRow>[] = [
    {
      key: 'month',
      header: 'Month / Cohort',
      render: (row) => (
        <span className="type-label text-on-surface">{row.month}</span>
      ),
    },
    {
      key: 'farmer',
      header: 'Farmers Joined',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 font-medium text-primary tabular-nums">
          <ChartSwatch color={PIE_COLORS[0]} />
          {formatNumber(row.farmer || 0, 0)}
        </span>
      ),
    },
    {
      key: 'buyer',
      header: 'Buyers Joined',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 font-medium text-warning tabular-nums">
          <ChartSwatch color={PIE_COLORS[1]} />
          {formatNumber(row.buyer || 0, 0)}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Total New',
      align: 'right',
      render: (row) => (
        <span className="type-label text-on-surface tabular-nums">
          {formatNumber((row.farmer || 0) + (row.buyer || 0), 0)}
        </span>
      ),
    },
    {
      key: 'share',
      header: 'Producer Share',
      align: 'right',
      render: (row) => {
        const monthlyTotal = (row.farmer || 0) + (row.buyer || 0);
        const pct = monthlyTotal > 0 ? Math.round(((row.farmer || 0) / monthlyTotal) * 100) : 0;
        return (
          <span className="type-caption font-medium text-on-surface-variant tabular-nums">
            {pct}%
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Cohort Activity',
      align: 'right',
      render: (row) => {
        const monthlyTotal = (row.farmer || 0) + (row.buyer || 0);
        return (
          <Badge variant={monthlyTotal > 0 ? 'success' : 'outline'} size="sm">
            {monthlyTotal > 0 ? 'Active Inflow' : 'Steady'}
          </Badge>
        );
      },
    },
  ];

  const renderMobileRow = (row: CohortRow) => {
    const monthlyTotal = (row.farmer || 0) + (row.buyer || 0);
    return (
      <div className="p-4 flex items-center justify-between gap-3">
        <div>
          <p className="type-label text-on-surface">{row.month}</p>
          <p className="type-caption text-on-surface-variant tabular-nums mt-0.5">
            {formatNumber(row.farmer || 0, 0)} Farmers · {formatNumber(row.buyer || 0, 0)} Buyers
          </p>
        </div>
        <div className="text-right space-y-1">
          <p className="type-label text-on-surface tabular-nums">
            {formatNumber(monthlyTotal, 0)} total
          </p>
          <Badge variant={monthlyTotal > 0 ? 'success' : 'outline'} size="sm">
            {monthlyTotal > 0 ? 'Active Inflow' : 'Steady'}
          </Badge>
        </div>
      </div>
    );
  };

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title="User Growth & Demographics"
        description="Monitor producer onboarding, consumer acquisition velocity, cohort composition, and active platform accounts."
        badge={<Badge variant="brand">User Intelligence</Badge>}
        actions={
          <Button
            type="button"
            variant="tonal"
            size="sm"
            leftIcon={<AppIcon name="download" size="sm" />}
            onClick={handleExport}
            isLoading={exporting}
          >
            Export Users CSV
          </Button>
        }
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Top Metric Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title="Total Producers"
          value={formatNumber(summary.totalFarmers, 0)}
          icon={<AppIcon name="leaf" size="md" />}
          deltaLabel={data?.new_farmers_month ? `+${data.new_farmers_month} this month` : undefined}
          description="Registered active farmers"
          variant="emerald"
          delay={0}
        />
        <KPICard
          title="Total Buyers"
          value={formatNumber(summary.totalBuyers, 0)}
          icon={<AppIcon name="bag" size="md" />}
          deltaLabel={data?.new_buyers_month ? `+${data.new_buyers_month} this month` : undefined}
          description="Registered buyer accounts"
          variant="info"
          delay={0.05}
        />
        <KPICard
          title="Buyer / Farmer Ratio"
          value={`${summary.buyerRatio} : 1`}
          icon={<AppIcon name="trending-up" size="md" />}
          description="Demand-to-supply ratio"
          variant="brand"
          delay={0.1}
        />
        <KPICard
          title="Active Users (7d)"
          value={formatNumber(summary.activeUsers, 0)}
          icon={<AppIcon name="users" size="md" />}
          deltaLabel={
            summary.totalUsers > 0 ? `${summary.activeSharePct}% of total accounts` : undefined
          }
          description="Active sessions within 7 days"
          variant="purple"
          delay={0.15}
        />
      </div>

      {/* 3. Charts Row */}
      <div className="grid grid-cols-1 min-[1200px]:grid-cols-12 gap-4 min-[600px]:gap-6">
        <ChartCard
          className="min-[1200px]:col-span-8"
          icon="chart-bar"
          title="Monthly Registration Trajectory"
          description="Monthly onboarding comparing producers versus retail and commercial buyers."
          loading={loading}
          isEmpty={cohortRows.length === 0}
          emptyMessage="No registration trend history available."
          heightClassName="h-80"
          headerAction={
            <div
              role="tablist"
              aria-label="Chart display mode"
              className="inline-flex rounded-[var(--radius-chip)] bg-surface-container p-1 border border-outline-variant gap-1"
            >
              {(['grouped', 'stacked'] as const).map((mode) => {
                const selected = chartMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setChartMode(mode)}
                    className={cn(
                      'state focus-ring touch-target min-h-[var(--size-chip-h)] px-3 type-caption font-medium rounded-[var(--radius-sm)] transition-colors duration-[var(--motion-fast)] border capitalize cursor-pointer',
                      selected
                        ? 'bg-primary-container text-on-primary-container border-primary/20'
                        : 'border-transparent text-on-surface-variant hover:text-on-surface'
                    )}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={cohortRows}
              margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
            >
              <CartesianGrid {...CHART_GRID_PROPS} />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={CHART_AXIS_TICK_STYLE}
              />
              <YAxis
                width={36}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={CHART_AXIS_TICK_STYLE}
                allowDecimals={false}
              />
              <Tooltip
                content={<ChartTooltip suffix=" users" />}
                cursor={CHART_BAR_CURSOR}
              />
              <Legend
                verticalAlign="top"
                align="right"
                iconType="circle"
                iconSize={8}
                wrapperStyle={CHART_LEGEND_STYLE}
              />
              <Bar
                dataKey="farmer"
                name="Farmers"
                fill={PIE_COLORS[0]}
                isAnimationActive={!prefersReducedMotion}
                stackId={chartMode === 'stacked' ? 'a' : undefined}
                radius={chartMode === 'stacked' ? [0, 0, 0, 0] : [6, 6, 0, 0]}
                maxBarSize={44}
              />
              <Bar
                dataKey="buyer"
                name="Buyers"
                fill={PIE_COLORS[1]}
                isAnimationActive={!prefersReducedMotion}
                stackId={chartMode === 'stacked' ? 'a' : undefined}
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          className="min-[1200px]:col-span-4"
          icon="users"
          title="Role Demographics"
          description="Aggregate ecosystem participant proportion."
          loading={loading}
          isEmpty={summary.totalUsers === 0}
          emptyMessage="No registered users recorded yet."
          heightClassName="h-auto"
          footer={
            <div className="w-full space-y-2.5">
              {roleSummary.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ChartSwatch color={item.color} size="md" />
                    <div className="min-w-0">
                      <p className="type-label text-on-surface">{item.label}</p>
                      <p className="type-caption text-on-surface-variant truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="type-label text-on-surface">
                      {formatNumber(item.count, 0)}
                    </p>
                    <p className={cn('type-caption font-medium', item.pctClass)}>
                      {summary.totalUsers > 0
                        ? `${((item.count / summary.totalUsers) * 100).toFixed(1)}%`
                        : '0%'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          }
        >
          <div className="h-52 w-full relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={userDistributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                  nameKey="name"
                  stroke="none"
                  isAnimationActive={!prefersReducedMotion}
                >
                  {userDistributionData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(val) =>
                        `${formatNumber(val, 0)} (${
                          summary.totalUsers > 0 ? ((val / summary.totalUsers) * 100).toFixed(1) : 0
                        }%)`
                      }
                    />
                  }
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="type-caption font-medium text-on-surface-variant">
                Total Users
              </span>
              <span className="type-title font-medium text-on-surface tabular-nums">
                {formatNumber(summary.totalUsers, 0)}
              </span>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* 4. Historical Monthly Cohort Table */}
      <DataTable
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AppIcon name="layers" size="md" className="text-primary shrink-0" />
              <h3 className="type-subtitle text-on-surface">Historical Monthly Inflow</h3>
            </div>
            <span className="type-caption font-medium text-on-surface-variant tabular-nums">
              {cohortRows.length} Reporting Cycles
            </span>
          </div>
        }
        columns={columns}
        data={cohortRows}
        isLoading={loading}
        skeletonRows={6}
        renderMobileRow={renderMobileRow}
        emptyState={{
          icon: <AppIcon name="users" size="xl" className="text-on-surface-variant" />,
          title: 'No historical cohorts recorded yet',
          description: 'Monthly sign-up metrics appear here once registrations are aggregated.',
        }}
      />
    </WorkspacePage>
  );
};

export default UserAnalytics;
