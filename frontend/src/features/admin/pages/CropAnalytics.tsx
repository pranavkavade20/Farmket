import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  CHART_VERTICAL_GRID_PROPS,
  ChartCard,
  ChartTooltip,
  KPICard,
  getChartSeriesColor,
  truncateChartLabel,
} from '@/components/charts';
import {
  AppIcon,
  Badge,
  CropStageBadge,
  DataTable,
  ErrorState,
  PageHeader,
  PageSkeleton,
  WorkspacePage,
  WorkspaceState,
  type ColumnDef,
  type CropStage,
} from '@/components/ui';
import { useSEO } from '@/hooks';
import { translateActive, useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { extractApiErrorMessage, formatDate, formatNumber } from '@/lib/utils';
import { AdminAnalyticsNav } from '../components';
import {
  adminAnalyticsService,
  type AdminCropData,
  type HarvestData,
} from '../services/adminAnalyticsService';
import { formatDaysUntilHarvest } from '../utils/adminAnalyticsHelpers';

interface CropFetchState {
  settledKey: string;
  data: AdminCropData | null;
  error: string | null;
}

interface HarvestRow extends HarvestData {
  rowId: string;
}

export const CropAnalytics: React.FC = () => {
  const { t, locale } = useI18n();
  useSEO({
    title: t('adminCrops.seoTitle'),
    description: t('adminCrops.seoDesc'),
  });

  const prefersReducedMotion = useReducedMotion() ?? false;
  const [reloadTick, setReloadTick] = useState(0);
  const [nowMs] = useState(() => Date.now());
  const [fetchState, setFetchState] = useState<CropFetchState>({
    settledKey: '',
    data: null,
    error: null,
  });

  const requestKey = `crops|${reloadTick}`;
  const loading = fetchState.settledKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    adminAnalyticsService
      .getCropAnalytics()
      .then((res) => {
        if (cancelled) return;
        setFetchState({ settledKey: requestKey, data: res, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setFetchState((prev) => ({
          settledKey: requestKey,
          data: prev.data,
          error: extractApiErrorMessage(error, translateActive('adminCrops.loadErrorFallback')),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const data = fetchState.data;
  const harvestRows = useMemo<HarvestRow[]>(
    () =>
      (data?.upcoming_harvests || []).map((row, idx) => ({
        ...row,
        rowId: `${row.id ?? row.product}-${idx}`,
      })),
    [data?.upcoming_harvests]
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
            title={t('adminCrops.loadErrorTitle')}
            description={fetchState.error}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            retrying={loading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const topCrops = data?.top_crops || [];
  const topCropLeader = topCrops[0]?.name || t('adminCrops.fallbackProduce');
  const topCropCount = topCrops[0]?.count || 0;
  const distinctCropsCount = topCrops.length;
  const scheduledHarvestsCount = harvestRows.length;
  const totalTracked = data?.total_tracked_crops ?? scheduledHarvestsCount + topCropCount;

  const columns: ColumnDef<HarvestRow>[] = [
    {
      key: 'product',
      header: t('adminCrops.colProduct'),
      render: (row) => (
        <span className="type-label text-on-surface block truncate max-w-[220px]">
          {row.product}
        </span>
      ),
    },
    {
      key: 'farmer',
      header: t('adminCrops.colFarmer'),
      render: (row) => (
        <div className="flex items-center gap-1.5 type-body-small text-on-surface-variant">
          <AppIcon name="user" size="sm" className="text-primary shrink-0" />
          <span className="truncate max-w-[180px]">{row.farmer}</span>
        </div>
      ),
    },
    {
      key: 'stage',
      header: t('adminCrops.colStage'),
      render: (row) => <CropStageBadge stage={(row.stage || 'GROWING') as CropStage} />,
    },
    {
      key: 'expected_date',
      header: t('adminCrops.colExpectedDate'),
      align: 'right',
      render: (row) => (
        <div className="tabular-nums">
          <div className="type-caption font-medium text-on-surface">
            {formatDate(row.expected_date, undefined, locale)}
          </div>
          <div className="type-caption text-warning font-medium">
            {formatDaysUntilHarvest(row.expected_date, nowMs, t, locale)}
          </div>
        </div>
      ),
    },
    {
      key: 'yield',
      header: t('adminCrops.colYield'),
      align: 'right',
      render: (row) => (
        <span className="type-label text-on-surface tabular-nums">
          {row.expected_quantity
            ? `${formatNumber(row.expected_quantity, 0)} ${getUnitLabel(t, 'kg')}`
            : '—'}
        </span>
      ),
    },
    {
      key: 'organic',
      header: t('adminCrops.colCertification'),
      align: 'right',
      render: (row) => (
        <Badge variant={row.organic ? 'success' : 'outline'} size="sm">
          {row.organic ? t('adminCrops.badgeOrganic') : t('adminCrops.badgeStandard')}
        </Badge>
      ),
    },
  ];

  const renderMobileRow = (row: HarvestRow) => (
    <div className="p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="type-subtitle text-on-surface truncate">{row.product}</p>
          <p className="type-caption text-on-surface-variant truncate">{row.farmer}</p>
        </div>
        <CropStageBadge stage={(row.stage || 'GROWING') as CropStage} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-outline-variant">
        <span className="type-caption font-medium text-warning tabular-nums">
          {formatDate(row.expected_date, undefined, locale)} ·{' '}
          {formatDaysUntilHarvest(row.expected_date, nowMs, t, locale)}
        </span>
        <Badge variant={row.organic ? 'success' : 'outline'} size="sm">
          {row.organic ? t('adminCrops.badgeOrganic') : t('adminCrops.badgeStandard')}
        </Badge>
      </div>
    </div>
  );

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title={t('adminCrops.title')}
        description={t('adminCrops.description')}
        badge={<Badge variant="brand">{t('adminCrops.badge')}</Badge>}
      />

      {/* Compact mobile/tablet navigation */}
      <AdminAnalyticsNav />

      {/* 2. Top Metric Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[1200px]:grid-cols-4 gap-4">
        <KPICard
          title={t('adminCrops.kpiTopVariety')}
          value={topCropLeader}
          icon={<AppIcon name="leaf" size="md" />}
          deltaLabel={t('adminCrops.kpiTopVarietyDelta', { count: topCropCount })}
          description={t('adminCrops.kpiTopVarietyDesc')}
          variant="brand"
          delay={0}
        />
        <KPICard
          title={t('adminCrops.kpiTrackedCycles')}
          value={formatNumber(totalTracked, 0)}
          icon={<AppIcon name="layers" size="md" />}
          description={t('adminCrops.kpiTrackedCyclesDesc')}
          variant="emerald"
          delay={0.05}
        />
        <KPICard
          title={t('adminCrops.kpiScheduledHarvests')}
          value={formatNumber(scheduledHarvestsCount, 0)}
          icon={<AppIcon name="calendar" size="md" />}
          description={t('adminCrops.kpiScheduledDesc')}
          variant="info"
          delay={0.1}
        />
        <KPICard
          title={t('adminCrops.kpiVarieties')}
          value={formatNumber(distinctCropsCount, 0)}
          icon={<AppIcon name="leaf" size="md" />}
          description={t('adminCrops.kpiVarietiesDesc')}
          variant="purple"
          delay={0.15}
        />
      </div>

      {/* 3. Visualizations */}
      <div className="grid grid-cols-1 min-[1200px]:grid-cols-12 gap-4 min-[600px]:gap-6">
        <ChartCard
          className="min-[1200px]:col-span-7"
          icon="trending-up"
          title={t('adminCrops.topCropsTitle')}
          description={t('adminCrops.topCropsDesc')}
          loading={loading}
          isEmpty={topCrops.length === 0}
          emptyMessage={t('adminCrops.topCropsEmpty')}
          heightClassName="h-auto"
          footer={
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 min-[600px]:grid-cols-3 gap-2">
              {topCrops.slice(0, 3).map((crop, i) => (
                <div
                  key={crop.name}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant type-caption"
                >
                  <span className="font-medium text-on-surface truncate">
                    #{i + 1} {crop.name}
                  </span>
                  <span className="font-medium text-primary shrink-0 tabular-nums">
                    {formatNumber(crop.count, 0)}
                  </span>
                </div>
              ))}
            </div>
          }
        >
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topCrops}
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
                  content={<ChartTooltip suffix={t('adminMarketplace.listingsSuffix')} />}
                  cursor={CHART_BAR_CURSOR}
                />
                <Bar
                  dataKey="count"
                  name={t('adminMarketplace.seriesListings')}
                  isAnimationActive={!prefersReducedMotion}
                  animationDuration={350}
                  radius={[0, 6, 6, 0]}
                  barSize={22}
                >
                  {topCrops.map((_, index) => (
                    <Cell key={`cell-crop-${index}`} fill={getChartSeriesColor(index)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <section className="min-[1200px]:col-span-5 rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-6 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <AppIcon name="calendar" size="md" className="text-primary shrink-0" />
              <h3 className="type-subtitle text-on-surface">{t('adminCrops.radarTitle')}</h3>
            </div>
            <p className="type-caption text-on-surface-variant mb-4">
              {t('adminCrops.radarDesc')}
            </p>

            <div className="space-y-3">
              {harvestRows.length > 0 ? (
                harvestRows.slice(0, 4).map((harvest) => (
                  <div
                    key={harvest.rowId}
                    className="p-3 rounded-[var(--radius-chip)] border border-outline-variant bg-surface-container flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="type-caption font-medium text-on-surface truncate">
                          {harvest.product}
                        </p>
                        {harvest.organic && (
                          <Badge variant="success" size="sm">
                            {t('adminCrops.badgeOrganic')}
                          </Badge>
                        )}
                      </div>
                      <p className="type-caption text-on-surface-variant truncate flex items-center gap-1 mt-0.5">
                        <AppIcon name="user" size="sm" className="shrink-0" />
                        {harvest.farmer}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <Badge
                        variant="warning"
                        size="sm"
                        icon={<AppIcon name="clock" size="sm" />}
                      >
                        {formatDaysUntilHarvest(harvest.expected_date, nowMs, t, locale)}
                      </Badge>
                      <p className="type-caption text-on-surface-variant mt-1 tabular-nums">
                        {formatDate(harvest.expected_date, undefined, locale)}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 text-on-surface-variant type-caption">
                  <AppIcon
                    name="calendar"
                    size="md"
                    className="mx-auto mb-2 text-primary opacity-60"
                  />
                  {t('adminCrops.radarEmpty')}
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-outline-variant type-caption text-on-surface-variant flex items-center justify-between">
            <span>{t('adminCrops.leadCropShare')}</span>
            <span className="font-medium text-on-surface tabular-nums">
              {topCropLeader} ({((topCropCount / (totalTracked || 1)) * 100).toFixed(0)}%)
            </span>
          </div>
        </section>
      </div>

      {/* 4. Harvest Pipeline DataTable */}
      <DataTable
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AppIcon name="calendar" size="md" className="text-primary shrink-0" />
              <h3 className="type-subtitle text-on-surface">
                {t('adminCrops.tableTitle')}
              </h3>
            </div>
            <span className="type-caption font-medium text-on-surface-variant tabular-nums">
              {t('adminCrops.batchesLogged', { count: harvestRows.length })}
            </span>
          </div>
        }
        columns={columns}
        data={harvestRows}
        isLoading={loading}
        skeletonRows={5}
        renderMobileRow={renderMobileRow}
        emptyState={{
          icon: <AppIcon name="calendar" size="xl" className="text-on-surface-variant" />,
          title: t('adminCrops.emptyTableTitle'),
          description: t('adminCrops.emptyTableDesc'),
        }}
      />
    </WorkspacePage>
  );
};

export default CropAnalytics;
