import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch } from '@/app/hooks';
import {
  AppIcon,
  Badge,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  PageHeader,
  Skeleton,
  WorkspacePage,
  WorkspaceState,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { AddTrackingModal } from '../components/AddTrackingModal';
import { CropCalendar } from '../components/CropCalendar';
import { CropCard } from '../components/CropCard';
import { CropDetailDrawer } from '../components/CropDetailDrawer';
import { CropNeedsAttention } from '../components/CropNeedsAttention';
import { CropOverviewStrip } from '../components/CropOverviewStrip';
import { CropTable } from '../components/CropTable';
import { ReservationManagement } from '../components/ReservationManagement';
import { StageUpdateModal } from '../components/StageUpdateModal';
import { WeatherAdvisoryPanel } from '../components/WeatherAdvisoryPanel';
import { useGetCropPlanningSummaryQuery, useGetCropsQuery } from '../cropsApi';
import { openAddTrackingModal, openCropDetail, openStageUpdateModal } from '../cropsSlice';
import {
  computeCropAnalytics,
  filterCropsByStageAndQuery,
  type CropFilterStage,
} from '../schemas/cropSchemas';
import { useI18n } from '@/i18n/I18nContext';
import { getCropAttentionItems } from '../utils/cropUtils';

const SkeletonCard = () => (
  <div className="bg-surface rounded-[var(--radius-card)] border border-outline-variant overflow-hidden flex flex-col">
    <Skeleton className="h-40 w-full rounded-none" />
    <div className="flex-1 p-5 flex flex-col justify-between space-y-4">
      <div className="space-y-2.5">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-3.5 w-1/3" />
        <Skeleton className="h-2 w-full rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Skeleton className="h-14 w-full rounded-[var(--radius-md)]" />
        <Skeleton className="h-14 w-full rounded-[var(--radius-md)]" />
      </div>
      <Skeleton className="h-10 w-full rounded-[var(--radius-button)]" />
    </div>
  </div>
);

export default function FarmerCropDashboard() {
  const { t, locale } = useI18n();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: crops, isLoading, error, refetch } = useGetCropsQuery();
  const { data: planningSummary } = useGetCropPlanningSummaryQuery();

  const [view, setView] = useState<'grid' | 'table' | 'calendar'>('grid');
  const searchQuery = searchParams.get('search') ?? '';
  const setSearchQuery = useCallback(
    (value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set('search', value);
          else next.delete('search');
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );
  const [filterStage, setFilterStage] = useState<CropFilterStage>('ALL');

  const analytics = useMemo(() => computeCropAnalytics(crops ?? []), [crops]);

  const filteredCrops = useMemo(
    () => filterCropsByStageAndQuery(crops ?? [], searchQuery, filterStage),
    [crops, searchQuery, filterStage]
  );

  const attentionItems = useMemo(
    () => getCropAttentionItems(crops ?? [], new Date(), t, locale),
    [crops, t, locale]
  );
  const primaryWeatherCropId = useMemo(() => {
    if (!crops || crops.length === 0) return null;
    const active = crops.find((c) => c.stage !== 'HARVESTED');
    return (active ?? crops[0]).id;
  }, [crops]);

  if (error) {
    return (
      <WorkspacePage>
        <WorkspaceState>
          <ErrorState
            title={t('cropPlanning.loadErrorTitle')}
            description={t('cropPlanning.loadErrorDesc')}
            onRetry={() => refetch()}
            retrying={isLoading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const viewTabs = [
    {
      id: 'grid' as const,
      label: t('inventory.viewCards'),
      icon: 'grid' as const,
      title: t('cropPlanning.viewCardGridTitle'),
    },
    {
      id: 'table' as const,
      label: t('inventory.viewTable'),
      icon: 'list' as const,
      title: t('cropPlanning.viewTableTitle'),
    },
    {
      id: 'calendar' as const,
      label: t('cropPlanning.viewSchedule'),
      icon: 'calendar' as const,
      title: t('cropPlanning.viewSchedule'),
    },
  ];

  const filterChips: ReadonlyArray<{
    id: CropFilterStage;
    label: string;
    count: number;
  }> = [
    { id: 'ALL', label: t('cropPlanning.chipAllCrops'), count: analytics.total },
    { id: 'GROWING', label: t('crops.growing'), count: analytics.growing },
    { id: 'HARVEST_SOON', label: t('cropPlanning.stripHarvestSoon'), count: analytics.harvestSoon },
    { id: 'READY_TO_SELL', label: t('cropPlanning.stripReadyToSell'), count: analytics.readyToSell },
    { id: 'HARVESTED', label: t('cropPlanning.stripCompleted'), count: analytics.completed },
  ];

  const hasActiveFilter = Boolean(searchQuery || filterStage !== 'ALL');
  const clearFiltersAction = hasActiveFilter ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        setSearchQuery('');
        setFilterStage('ALL');
      }}
    >
      {t('marketplace.clearFilters')}
    </Button>
  ) : undefined;

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title={t('cropPlanning.title')}
        description={t('cropPlanning.subtitle')}
        badge={
          <Badge variant="brand" className="tabular-nums">
            {t('cropPlanning.cropsBadge', { count: analytics.total })}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2.5 w-full min-[600px]:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => dispatch(openAddTrackingModal())}
              className="flex-1 min-[600px]:flex-none gap-2"
            >
              <AppIcon name="layers" size="sm" className="text-primary" />
              <span>{t('cropPlanning.trackExistingBtn')}</span>
            </Button>

            <Menu>
              <MenuTrigger>
                <Button
                  type="button"
                  variant="primary"
                  className="group flex-1 min-[600px]:flex-none gap-1.5"
                >
                  <AppIcon name="plus" size="sm" />
                  <span>{t('cropPlanning.addCropBtn')}</span>
                  <AppIcon
                    name="chevron-down"
                    size="sm"
                    className="transition-transform duration-[var(--motion-fast)] motion-reduce:transition-none group-data-[open=true]:rotate-180"
                  />
                </Button>
              </MenuTrigger>
              <MenuContent align="end" className="w-64">
                <MenuItem
                  icon="layers"
                  onClick={() => dispatch(openAddTrackingModal())}
                >
                  <div className="min-w-0 text-left">
                    <p className="type-label text-on-surface">{t('cropPlanning.menuTrackExisting')}</p>
                    <p className="type-caption text-on-surface-variant">
                      {t('cropPlanning.menuTrackExistingDesc')}
                    </p>
                  </div>
                </MenuItem>
                <MenuItem
                  icon="arrow-up-right"
                  onClick={() => navigate('/dashboard/products/new')}
                >
                  <div className="min-w-0 text-left">
                    <p className="type-label text-on-surface">{t('cropPlanning.menuCreateProduct')}</p>
                    <p className="type-caption text-on-surface-variant">
                      {t('cropPlanning.menuCreateProductDesc')}
                    </p>
                  </div>
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
        }
      />

      {/* 2. Crop Overview Strip */}
      <CropOverviewStrip
        analytics={analytics}
        activeFilter={filterStage}
        onSelectFilter={(filter) => setFilterStage(filter as CropFilterStage)}
      />

      {/* 2b. Harvest Schedule Health & Cutoff Summary (P7-CRP-01) */}
      {planningSummary && (
        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="type-subtitle text-on-surface">{t('cropPlanning.healthTitle')}</span>
              {planningSummary.summary.overdue_batches > 0 && (
                <Badge variant="danger" size="sm">
                  {t('cropPlanning.healthOverdue', {
                    count: planningSummary.summary.overdue_batches,
                  })}
                </Badge>
              )}
              {planningSummary.summary.upcoming_7d_batches > 0 && (
                <Badge variant="warning" size="sm">
                  {t('cropPlanning.healthDue7d', {
                    count: planningSummary.summary.upcoming_7d_batches,
                  })}
                </Badge>
              )}
              {planningSummary.summary.cutoff_locked_batches > 0 && (
                <Badge variant="info" size="sm">
                  {t('cropPlanning.healthCutoffClosed', {
                    count: planningSummary.summary.cutoff_locked_batches,
                  })}
                </Badge>
              )}
            </div>
            <p className="type-caption text-on-surface-variant tabular-nums">
              {t('cropPlanning.healthReservedLine', {
                reserved: planningSummary.summary.total_reserved_yield,
                expected: planningSummary.summary.total_expected_yield,
              })}
              {planningSummary.summary.avg_harvest_variance_days !== null
                ? t('cropPlanning.healthVarianceSuffix', {
                    days:
                      planningSummary.summary.avg_harvest_variance_days > 0
                        ? `+${planningSummary.summary.avg_harvest_variance_days}`
                        : planningSummary.summary.avg_harvest_variance_days,
                  })
                : ''}
            </p>
          </div>
        </div>
      )}

      {/* 2c. Farm Weather & Crop Advisory (P7-WTH-01) */}
      <WeatherAdvisoryPanel cropId={primaryWeatherCropId} />

      {/* 3. Needs Attention Section */}
      <CropNeedsAttention
        items={attentionItems}
        onUpdateStage={(id) => dispatch(openStageUpdateModal(id))}
        onViewDetails={(id) => dispatch(openCropDetail(id))}
      />

      {/* 4. Controls: Search, Filter Chips & View Switcher */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center justify-between gap-3">
          <div className="flex-1 min-[600px]:max-w-md w-full">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('cropPlanning.searchPlaceholder')}
              aria-label={t('cropPlanning.searchPlaceholder')}
              leftElement={<AppIcon name="search" size="sm" />}
              rightElement={
                searchQuery ? (
                  <IconButton
                    icon="close"
                    size="sm"
                    label={t('common.clearSearchAria')}
                    onClick={() => setSearchQuery('')}
                  />
                ) : undefined
              }
            />
          </div>

          {/* View Mode Toggle */}
          <div
            role="tablist"
            aria-label={t('cropPlanning.viewModesAria')}
            className="inline-flex items-center self-start min-[600px]:self-auto max-w-full overflow-x-auto custom-scrollbar gap-1 bg-surface-container border border-outline-variant p-0.5 rounded-[var(--radius-chip)] shrink-0"
          >
            {viewTabs.map((tab) => {
              const isSelected = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setView(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 min-h-[var(--size-chip-h)] px-2.5 min-[600px]:px-3 rounded-[var(--radius-sm)] type-label whitespace-nowrap shrink-0 transition-colors state focus-ring touch-target cursor-pointer',
                    isSelected
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                  title={tab.title}
                >
                  <AppIcon name={tab.icon} size="sm" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter Chips Row */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
          {filterChips.map((chip) => (
            <Chip
              key={chip.id}
              selected={filterStage === chip.id}
              onClick={() => setFilterStage(chip.id)}
            >
              <span>{chip.label}</span>
              <span className="ml-1 opacity-75 tabular-nums">({chip.count})</span>
            </Chip>
          ))}
        </div>
      </div>

      {/* 5. Main Views Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <div key={view}>
          {/* Cards View */}
          {view === 'grid' && (
            <>
              {crops && crops.length === 0 ? (
                <EmptyState
                  icon={<AppIcon name="leaf" size="xl" className="text-primary" />}
                  iconVariant="brand"
                  title={t('cropPlanning.emptyStartTitle')}
                  description={t('cropPlanning.emptyStartDesc')}
                  action={{
                    label: t('cropPlanning.emptyTrackFirstBtn'),
                    icon: <AppIcon name="plus" size="sm" />,
                    onClick: () => dispatch(openAddTrackingModal()),
                  }}
                  secondaryAction={{
                    label: t('farmerDashboard.addNewProduct'),
                    icon: <AppIcon name="arrow-up-right" size="sm" />,
                    variant: 'outline',
                    onClick: () => navigate('/dashboard/products/new'),
                  }}
                  className="max-w-2xl mx-auto py-16"
                />
              ) : filteredCrops.length === 0 ? (
                <EmptyState
                  icon={<AppIcon name="sparkles" size="xl" className="text-on-surface-variant" />}
                  iconVariant="neutral"
                  title={t('cropPlanning.emptyFilteredTitle')}
                  description={t('cropPlanning.emptyFilteredDesc')}
                  action={clearFiltersAction}
                  className="max-w-md mx-auto py-12"
                />
              ) : (
                <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 gap-5 items-stretch auto-rows-max">
                  {filteredCrops.map((crop, index) => (
                    <CropCard
                      key={crop.id}
                      crop={crop}
                      index={index}
                      onUpdateStage={(id) => dispatch(openStageUpdateModal(id))}
                      onViewDetails={(id) => dispatch(openCropDetail(id))}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {/* Table View */}
          {view === 'table' && <CropTable crops={filteredCrops} emptyAction={clearFiltersAction} />}

          {/* Calendar View */}
          {view === 'calendar' && (
            <CropCalendar crops={filteredCrops} emptyAction={clearFiltersAction} />
          )}
        </div>
      )}

      {/* 6. Quick Pre-Booking Queue */}
      <ReservationManagement />

      {/* 7. Drawers & Modals */}
      <CropDetailDrawer />
      <StageUpdateModal />
      <AddTrackingModal />
    </WorkspacePage>
  );
}
