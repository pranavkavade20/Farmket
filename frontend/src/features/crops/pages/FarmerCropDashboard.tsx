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

  const attentionItems = useMemo(() => getCropAttentionItems(crops ?? []), [crops]);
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
            title="Couldn't load your crops"
            description="Something went wrong while loading your crop lifecycles. Check your connection and try again."
            onRetry={() => refetch()}
            retrying={isLoading}
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const viewTabs = [
    { id: 'grid' as const, label: 'Cards', icon: 'grid' as const, title: 'Card Grid View' },
    { id: 'table' as const, label: 'Table', icon: 'list' as const, title: 'Table View' },
    {
      id: 'calendar' as const,
      label: 'Harvest Schedule',
      icon: 'calendar' as const,
      title: 'Harvest Schedule',
    },
  ];

  const filterChips: ReadonlyArray<{
    id: CropFilterStage;
    label: string;
    count: number;
  }> = [
    { id: 'ALL', label: 'All Crops', count: analytics.total },
    { id: 'GROWING', label: 'Growing', count: analytics.growing },
    { id: 'HARVEST_SOON', label: 'Harvest Soon', count: analytics.harvestSoon },
    { id: 'READY_TO_SELL', label: 'Ready to Sell', count: analytics.readyToSell },
    { id: 'HARVESTED', label: 'Completed', count: analytics.completed },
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
      Clear Filters
    </Button>
  ) : undefined;

  return (
    <WorkspacePage>
      {/* 1. Header */}
      <PageHeader
        title="My Crop Lifecycles"
        description="Monitor growth stages, forecast harvest dates, and manage pre-booking demand."
        badge={
          <Badge variant="brand" className="tabular-nums">
            {analytics.total} {analytics.total === 1 ? 'Crop' : 'Crops'}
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
              <span>Track Existing Crop</span>
            </Button>

            <Menu>
              <MenuTrigger>
                <Button
                  type="button"
                  variant="primary"
                  className="group flex-1 min-[600px]:flex-none gap-1.5"
                >
                  <AppIcon name="plus" size="sm" />
                  <span>Add Crop</span>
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
                    <p className="type-label text-on-surface">Track Existing Product</p>
                    <p className="type-caption text-on-surface-variant">
                      Link from current catalog listings
                    </p>
                  </div>
                </MenuItem>
                <MenuItem
                  icon="arrow-up-right"
                  onClick={() => navigate('/dashboard/products/new')}
                >
                  <div className="min-w-0 text-left">
                    <p className="type-label text-on-surface">Create New Product</p>
                    <p className="type-caption text-on-surface-variant">
                      Add & track a new harvest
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
              <span className="type-subtitle text-on-surface">Harvest Schedule Health</span>
              {planningSummary.summary.overdue_batches > 0 && (
                <Badge variant="danger" size="sm">
                  {planningSummary.summary.overdue_batches} overdue
                </Badge>
              )}
              {planningSummary.summary.upcoming_7d_batches > 0 && (
                <Badge variant="warning" size="sm">
                  {planningSummary.summary.upcoming_7d_batches} due within 7d
                </Badge>
              )}
              {planningSummary.summary.cutoff_locked_batches > 0 && (
                <Badge variant="info" size="sm">
                  {planningSummary.summary.cutoff_locked_batches} pre-book cutoff closed
                </Badge>
              )}
            </div>
            <p className="type-caption text-on-surface-variant tabular-nums">
              Reserved yield: {planningSummary.summary.total_reserved_yield} /{' '}
              {planningSummary.summary.total_expected_yield} planned units
              {planningSummary.summary.avg_harvest_variance_days !== null
                ? ` · Avg harvest variance: ${
                    planningSummary.summary.avg_harvest_variance_days > 0
                      ? `+${planningSummary.summary.avg_harvest_variance_days}`
                      : planningSummary.summary.avg_harvest_variance_days
                  }d`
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
              placeholder="Search crops by name or variety..."
              aria-label="Search crops by name or variety"
              leftElement={<AppIcon name="search" size="sm" />}
              rightElement={
                searchQuery ? (
                  <IconButton
                    icon="close"
                    size="sm"
                    label="Clear search"
                    onClick={() => setSearchQuery('')}
                  />
                ) : undefined
              }
            />
          </div>

          {/* View Mode Toggle */}
          <div
            role="tablist"
            aria-label="Crop display modes"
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
                  title="Start tracking your first crop"
                  description="Add your crops to monitor growth stages, forecast harvest dates, and connect produce with interested buyers."
                  action={{
                    label: 'Track Your First Crop',
                    icon: <AppIcon name="plus" size="sm" />,
                    onClick: () => dispatch(openAddTrackingModal()),
                  }}
                  secondaryAction={{
                    label: 'Add New Product',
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
                  title="No crops match your filters"
                  description="Try searching with different terms or reset your active lifecycle stage filter."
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
