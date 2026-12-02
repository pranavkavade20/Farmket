import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useGetCropsQuery } from '../cropsApi';
import { CropCard } from '../components/CropCard';
import { CropTable } from '../components/CropTable';
import { CropCalendar } from '../components/CropCalendar';
import { StageUpdateModal } from '../components/StageUpdateModal';
import { ReservationManagement } from '../components/ReservationManagement';
import { AddTrackingModal } from '../components/AddTrackingModal';
import { CropDetailDrawer } from '../components/CropDetailDrawer';
import { CropOverviewStrip } from '../components/CropOverviewStrip';
import { CropNeedsAttention } from '../components/CropNeedsAttention';
import { getCropAttentionItems } from '../utils/cropUtils';
import { useAppDispatch } from '@/app/hooks';
import { openAddTrackingModal, openStageUpdateModal, openCropDetail } from '../cropsSlice';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Alert, PageHeader, Badge, EmptyState, Icon, IconButton, Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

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
  const [filterStage, setFilterStage] = useState('ALL');
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);

  // Close add menu on outside click or Escape key
  useEffect(() => {
    if (!isAddMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(event.target as Node)) {
        setIsAddMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsAddMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAddMenuOpen]);

  // 1. Calculate Analytics for Overview Strip
  const analytics = useMemo(() => {
    if (!crops) return { total: 0, growing: 0, harvestSoon: 0, readyToSell: 0, completed: 0 };

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const growing = crops.filter((c) => c.stage === 'GROWING' || c.stage === 'PLANTED').length;

    const harvestSoon = crops.filter((c) => {
      if (c.stage === 'HARVESTED') return false;
      if (c.stage === 'NEAR_HARVEST') return true;
      if (!c.expected_harvest_date) return false;
      const hDate = new Date(c.expected_harvest_date);
      hDate.setHours(0, 0, 0, 0);
      const diffDays = (hDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
      return diffDays <= 14 && diffDays >= 0;
    }).length;

    const readyToSell = crops.filter((c) => Number(c.available_quantity) > 0).length;
    const completed = crops.filter((c) => c.stage === 'HARVESTED').length;

    return {
      total: crops.length,
      growing,
      harvestSoon,
      readyToSell,
      completed,
    };
  }, [crops]);

  // 2. Filter Crops by Search and Filter Stage
  const filteredCrops = useMemo(() => {
    if (!crops) return [];
    return crops.filter((crop) => {
      const name = (crop.product_details?.name || crop.crop_name || '').toLowerCase();
      const matchesSearch = name.includes(searchQuery.toLowerCase().trim());

      let matchesStage = true;
      if (filterStage === 'GROWING') {
        matchesStage = crop.stage === 'GROWING' || crop.stage === 'PLANTED';
      } else if (filterStage === 'HARVEST_SOON') {
        if (crop.stage === 'HARVESTED') return false;
        if (crop.stage === 'NEAR_HARVEST') return true;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const hDate = new Date(crop.expected_harvest_date);
        hDate.setHours(0, 0, 0, 0);
        const diffDays = (hDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
        matchesStage = diffDays <= 14 && diffDays >= 0;
      } else if (filterStage === 'READY_TO_SELL') {
        matchesStage = Number(crop.available_quantity) > 0;
      } else if (filterStage === 'HARVESTED') {
        matchesStage = crop.stage === 'HARVESTED';
      }

      return matchesSearch && matchesStage;
    });
  }, [crops, searchQuery, filterStage]);

  // 3. Extract actionable "Needs Attention" items
  const attentionItems = useMemo(() => {
    if (!crops) return [];
    return getCropAttentionItems(crops);
  }, [crops]);

  if (error) {
    return (
      <div className="w-full max-w-2xl mx-auto py-12 px-4">
        <Alert
          variant="danger"
          title="Couldn't load your crops"
          action={
            <Button size="sm" variant="outline" onClick={() => refetch()} className="gap-1.5">
              <Icon name="refresh" size="sm" aria-hidden="true" />
              Try Again
            </Button>
          }
        >
          Something went wrong while getting your crop information. Please check your internet connection or try again.
        </Alert>
      </div>
    );
  }

  const viewTabs = [
    { id: 'grid' as const, label: 'Cards', icon: 'grid_view' as const, title: 'Card Grid View' },
    { id: 'table' as const, label: 'Table', icon: 'view_list' as const, title: 'Table View' },
    { id: 'calendar' as const, label: 'Harvest Schedule', icon: 'calendar_month' as const, title: 'Harvest Schedule' },
  ];

  const filterChips = [
    { id: 'ALL', label: 'All Crops', count: analytics.total },
    { id: 'GROWING', label: 'Growing', count: analytics.growing },
    { id: 'HARVEST_SOON', label: 'Harvest Soon', count: analytics.harvestSoon },
    { id: 'READY_TO_SELL', label: 'Ready to Sell', count: analytics.readyToSell },
    { id: 'HARVESTED', label: 'Completed', count: analytics.completed },
  ];

  return (
    <div className="w-full space-y-6 min-[600px]:space-y-8">
      {/* 1. Header with PageHeader primitive */}
      <PageHeader
        title="My Crop Lifecycles"
        description="Monitor growth stages, forecast harvest dates, and manage pre-booking demand."
        badge={
          <Badge variant="brand">
            {analytics.total} {analytics.total === 1 ? 'Crop' : 'Crops'}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2.5 w-full min-[600px]:w-auto relative" ref={addMenuRef}>
            <Button
              variant="outline"
              onClick={() => dispatch(openAddTrackingModal())}
              className="flex-1 min-[600px]:flex-none gap-2"
            >
              <Icon name="layers" size="sm" className="text-primary" aria-hidden="true" />
              <span>Track Existing Crop</span>
            </Button>

            <div className="relative flex-1 min-[600px]:flex-none">
              <Button
                variant="filled"
                onClick={() => setIsAddMenuOpen((prev) => !prev)}
                className="w-full min-[600px]:w-auto gap-1.5"
                aria-haspopup="menu"
                aria-expanded={isAddMenuOpen}
              >
                <Icon name="add" size="sm" aria-hidden="true" />
                <span>Add Crop</span>
                <Icon
                  name="expand_more"
                  size="sm"
                  className={cn('transition-transform', isAddMenuOpen && 'rotate-180')}
                  aria-hidden="true"
                />
              </Button>

              {/* Quick Choice Dropdown */}
              {isAddMenuOpen && (
                <div
                  className="absolute right-0 top-12 z-30 w-64 bg-surface-container rounded-[var(--radius-card)] shadow-e2 border border-outline-variant p-2 space-y-1"
                  role="menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsAddMenuOpen(false);
                      dispatch(openAddTrackingModal());
                    }}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-[var(--radius-sm)] hover:bg-surface-variant/60 text-left transition-colors state focus-ring cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                      <Icon name="layers" size="sm" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="[font:var(--type-label)] text-on-surface">Track Existing Product</p>
                      <p className="[font:var(--type-caption)] text-on-surface-variant truncate">
                        From current catalog listings
                      </p>
                    </div>
                  </button>

                  <Link
                    to="/dashboard/products/new"
                    role="menuitem"
                    onClick={() => setIsAddMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-[var(--radius-sm)] hover:bg-surface-variant/60 text-left transition-colors state focus-ring"
                  >
                    <div className="w-8 h-8 rounded-[var(--radius-sm)] bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                      <Icon name="north_east" size="sm" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="[font:var(--type-label)] text-on-surface">Create New Product</p>
                      <p className="[font:var(--type-caption)] text-on-surface-variant truncate">
                        Create & track a new harvest
                      </p>
                    </div>
                  </Link>
                </div>
              )}
            </div>
          </div>
        }
      />

      {/* 2. Crop Overview Strip */}
      <CropOverviewStrip
        analytics={analytics}
        activeFilter={filterStage}
        onSelectFilter={(filter) => setFilterStage(filter)}
      />

      {/* 3. Needs Attention Section */}
      <CropNeedsAttention
        items={attentionItems}
        onUpdateStage={(id) => dispatch(openStageUpdateModal(id))}
        onViewDetails={(id) => dispatch(openCropDetail(id))}
      />

      {/* 4. Controls: Search, Filter Chips & View Switcher */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col min-[600px]:flex-row items-stretch min-[600px]:items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative flex-1 min-[600px]:max-w-md w-full flex items-center h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface-container border border-outline-variant focus-within:border-primary px-3.5 gap-2 transition-colors">
            <Icon name="search" size="sm" className="text-on-surface-variant shrink-0 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search crops by name or variety..."
              aria-label="Search crops by name or variety"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-0 bg-transparent [font:var(--type-body)] text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
            {searchQuery && (
              <IconButton
                icon="close"
                label="Clear search"
                onClick={() => setSearchQuery('')}
              />
            )}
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
                    'inline-flex items-center gap-1.5 min-h-[var(--size-chip-h)] px-2.5 min-[600px]:px-3 rounded-[var(--radius-sm)] [font:var(--type-label)] whitespace-nowrap shrink-0 transition-colors state focus-ring touch-target cursor-pointer',
                    isSelected
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  )}
                  title={tab.title}
                >
                  <Icon name={tab.icon} size="sm" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter Chips Row */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
          {filterChips.map((chip) => {
            const isActive = filterStage === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilterStage(chip.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 min-h-[var(--size-chip-h)] px-3.5 rounded-[var(--radius-chip)] [font:var(--type-label)] transition-colors cursor-pointer shrink-0 border state focus-ring touch-target',
                  isActive
                    ? 'bg-secondary-container text-on-secondary-container border-transparent'
                    : 'bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface'
                )}
              >
                <span>{chip.label}</span>
                <span
                  className={cn(
                    '[font:var(--type-caption)] px-1.5 py-0.5 rounded-full font-medium tabular-nums',
                    isActive
                      ? 'bg-primary/15 text-primary'
                      : 'bg-surface text-on-surface-variant'
                  )}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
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
                /* Full Empty State: No crops at all */
                <EmptyState
                  icon={<Icon name="eco" size="md" className="h-8 w-8 text-primary" />}
                  iconVariant="brand"
                  title="Start tracking your first crop"
                  description="Add your crops to monitor growth stages, forecast harvest dates, and connect produce with interested buyers."
                  action={{
                    label: 'Track Your First Crop',
                    icon: <Icon name="add" size="sm" aria-hidden="true" />,
                    onClick: () => dispatch(openAddTrackingModal()),
                  }}
                  secondaryAction={{
                    label: 'Add New Product',
                    icon: <Icon name="north_east" size="sm" aria-hidden="true" />,
                    variant: 'outline',
                    onClick: () => navigate('/dashboard/products/new'),
                  }}
                  className="max-w-2xl mx-auto py-16"
                />
              ) : filteredCrops.length === 0 ? (
                /* Filter Empty State */
                <EmptyState
                  icon={<Icon name="auto_awesome" size="md" className="h-7 w-7 text-on-surface-variant" />}
                  iconVariant="neutral"
                  title="No crops match your filters"
                  description="Try searching with different terms or reset your active lifecycle stage filter."
                  action={{
                    label: 'Clear Filters',
                    variant: 'outline',
                    onClick: () => {
                      setSearchQuery('');
                      setFilterStage('ALL');
                    },
                  }}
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
          {view === 'table' && (
            <div className="bg-surface rounded-[var(--radius-card)] border border-outline-variant overflow-hidden">
              <CropTable crops={filteredCrops} />
            </div>
          )}

          {/* Calendar View (Harvest Schedule Agenda) */}
          {view === 'calendar' && <CropCalendar crops={filteredCrops} />}
        </div>
      )}

      {/* 6. Collapsible Reservation Management Section */}
      <ReservationManagement />

      {/* 7. Drawers & Modals */}
      <CropDetailDrawer />
      <StageUpdateModal />
      <AddTrackingModal />
    </div>
  );
}
