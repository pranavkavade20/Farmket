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
import { translateActive, useI18n } from '@/i18n/I18nContext';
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
  const { t } = useI18n();
  useSEO({
    title: t('adminUsers.seoTitle'),
    description: t('adminUsers.seoDesc'),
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
          error: extractApiErrorMessage(error, translateActive('adminUsers.loadErrorFallback')),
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
      toast.success(t('adminUsers.exportSuccess'));
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('adminUsers.exportError')));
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
            title={t('adminUsers.loadErrorTitle')}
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
    { name: t('adminDashboard.seriesFarmers'), value: summary.totalFarmers },
    { name: t('adminDashboard.seriesBuyers'), value: summary.totalBuyers },
  ];

  const roleSummary = [
    {
      key: 'farmers',
      label: t('adminDashboard.seriesFarmers'),
      subtitle: t('adminUsers.roleFarmersSub'),
      count: summary.totalFarmers,
      color: PIE_COLORS[0],
      pctClass: 'text-primary',
    },
    {
      key: 'buyers',
      label: t('adminDashboard.seriesBuyers'),
      subtitle: t('adminUsers.roleBuyersSub'),
      count: summary.totalBuyers,
      color: PIE_COLORS[1],
      pctClass: 'text-warning',
    },
  ];

  const columns: ColumnDef<CohortRow>[] = [
    {
      key: 'month',
      header: t('adminUsers.colMonth'),
      render: (row) => (
        <span className="type-label text-on-surface">{row.month}</span>
      ),
    },
    {
      key: 'farmer',
      header: t('adminUsers.colFarmersJoined'),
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
      header: t('adminUsers.colBuyersJoined'),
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
      header: t('adminUsers.colTotalNew'),
      align: 'right',
      render: (row) => (
        <span className="type-label text-on-surface tabular-nums">
          {formatNumber((row.farmer || 0) + (row.buyer || 0), 0)}
        </span>
      ),
    },
    {
      key: 'share',
      header: t('adminUsers.colProducerShare'),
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
      header: t('adminUsers.colActivity'),
      align: 'right',
      render: (row) => {
        const monthlyTotal = (row.farmer || 0) + (row.buyer || 0);
        return (
          <Badge variant={monthlyTotal > 0 ? 'success' : 'outline'} size="sm">
            {monthlyTotal > 0 ? t('adminUsers.statusActiveInflow') : t('adminUsers.statusSteady')}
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
            {t('adminUsers.mobileRowLine', {
              farmers: formatNumber(row.farmer || 0, 0),
              buyers: formatNumber(row.buyer || 0, 0),
            })}
          </p>
        </div>
        <div className="text-right space-y-1">
          <p className="type-label text-on-surface tabular-nums">
            {t('adminUsers.mobileTotal', { total: formatNumber(monthlyTotal, 0) })}
          </p>
          <Badge variant={monthlyTotal > 0 ? 'success' : 'outline'} size="sm">
            {monthlyTotal > 0 ? t('adminUsers.statusActiveInflow') : t('adminUsers.statusSteady')}
          </Badge>
        </div>
      </div>
    );
  };

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title={t('adminUsers.title')}
        description={t('adminUsers.description')}
        badge={<Badge variant="brand">{t('adminUsers.badge')}</Badge>}
        actions={
          <Button
            type="button"
            variant="tonal"
            size="sm"
            leftIcon={<AppIcon name="download" size="sm" />}
            onClick={handleExport}
            isLoading={exporting}
          >
            {t('adminUsers.exportBtn')}
          </Button>
        }
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Top Metric Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title={t('adminUsers.kpiProducers')}
          value={formatNumber(summary.totalFarmers, 0)}
          icon={<AppIcon name="leaf" size="md" />}
          deltaLabel={
            data?.new_farmers_month
              ? t('adminUsers.deltaThisMonth', { count: data.new_farmers_month })
              : undefined
          }
          description={t('adminUsers.kpiProducersDesc')}
          variant="emerald"
          delay={0}
        />
        <KPICard
          title={t('adminUsers.kpiBuyers')}
          value={formatNumber(summary.totalBuyers, 0)}
          icon={<AppIcon name="bag" size="md" />}
          deltaLabel={
            data?.new_buyers_month
              ? t('adminUsers.deltaThisMonth', { count: data.new_buyers_month })
              : undefined
          }
          description={t('adminUsers.kpiBuyersDesc')}
          variant="info"
          delay={0.05}
        />
        <KPICard
          title={t('adminUsers.kpiRatio')}
          value={`${summary.buyerRatio} : 1`}
          icon={<AppIcon name="trending-up" size="md" />}
          description={t('adminUsers.kpiRatioDesc')}
          variant="brand"
          delay={0.1}
        />
        <KPICard
          title={t('adminUsers.kpiActive7d')}
          value={formatNumber(summary.activeUsers, 0)}
          icon={<AppIcon name="users" size="md" />}
          deltaLabel={
            summary.totalUsers > 0
              ? t('adminUsers.kpiActiveShareDelta', { pct: summary.activeSharePct })
              : undefined
          }
          description={t('adminUsers.kpiActive7dDesc')}
          variant="purple"
          delay={0.15}
        />
      </div>

      {/* 3. Charts Row */}
      <div className="grid grid-cols-1 min-[1200px]:grid-cols-12 gap-4 min-[600px]:gap-6">
        <ChartCard
          className="min-[1200px]:col-span-8"
          icon="chart-bar"
          title={t('adminUsers.trajectoryTitle')}
          description={t('adminUsers.trajectoryDesc')}
          loading={loading}
          isEmpty={cohortRows.length === 0}
          emptyMessage={t('adminUsers.trajectoryEmpty')}
          heightClassName="h-80"
          headerAction={
            <div
              role="tablist"
              aria-label={t('adminUsers.chartModeAria')}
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
                      'state focus-ring touch-target min-h-[var(--size-chip-h)] px-3 type-caption font-medium rounded-[var(--radius-sm)] transition-colors duration-[var(--motion-fast)] border cursor-pointer',
                      selected
                        ? 'bg-primary-container text-on-primary-container border-primary/20'
                        : 'border-transparent text-on-surface-variant hover:text-on-surface'
                    )}
                  >
                    {mode === 'grouped' ? t('adminUsers.modeGrouped') : t('adminUsers.modeStacked')}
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
                content={<ChartTooltip suffix={t('adminDashboard.tooltipUsersSuffix')} />}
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
                name={t('adminDashboard.seriesFarmers')}
                fill={PIE_COLORS[0]}
                isAnimationActive={!prefersReducedMotion}
                stackId={chartMode === 'stacked' ? 'a' : undefined}
                radius={chartMode === 'stacked' ? [0, 0, 0, 0] : [6, 6, 0, 0]}
                maxBarSize={44}
              />
              <Bar
                dataKey="buyer"
                name={t('adminDashboard.seriesBuyers')}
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
          title={t('adminUsers.pieTitle')}
          description={t('adminUsers.pieDesc')}
          loading={loading}
          isEmpty={summary.totalUsers === 0}
          emptyMessage={t('adminUsers.pieEmpty')}
          heightClassName="h-auto"
          footer={
            <div className="w-full space-y-2.5">
              {roleSummary.map((item) => (
                <div
                  key={item.key}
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
                {t('adminUsers.totalUsersCenter')}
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
              <h3 className="type-subtitle text-on-surface">{t('adminUsers.tableTitle')}</h3>
            </div>
            <span className="type-caption font-medium text-on-surface-variant tabular-nums">
              {t('adminUsers.cyclesBadge', { count: cohortRows.length })}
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
          title: t('adminUsers.emptyTableTitle'),
          description: t('adminUsers.emptyTableDesc'),
        }}
      />
    </WorkspacePage>
  );
};

export default UserAnalytics;
