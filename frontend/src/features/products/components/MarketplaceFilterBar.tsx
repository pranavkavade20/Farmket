import React from 'react';
import { Link } from 'react-router-dom';
import {
  AppIcon,
  Badge,
  Button,
  IconButton,
  Input,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@/components/ui';
import { formatNumber } from '@/lib/utils/format';
import { SORT_OPTIONS, type AvailabilityFilter, type SortOption } from '../utils/marketplaceQuery';

export interface MarketplaceFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  onClearSearch: () => void;
  activeFilterCount: number;
  onOpenMobileFilters: () => void;
  showSavedShortcut?: boolean;
}

export const MarketplaceFilterBar: React.FC<MarketplaceFilterBarProps> = ({
  search,
  onSearchChange,
  onClearSearch,
  activeFilterCount,
  onOpenMobileFilters,
  showSavedShortcut = false,
}) => (
  <header className="flex flex-col gap-[var(--space-4)] pb-[var(--space-4)] border-b border-outline-variant min-w-0">
    {/* Compact Discovery Header + Primary Search */}
    <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-center justify-between gap-[var(--space-4)] min-w-0">
      <div className="flex flex-col gap-[var(--space-1)] min-w-0">
        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
          <h1 className="type-headline min-[600px]:type-display text-on-surface m-0">
            Explore Fresh Harvests
          </h1>
          <Badge
            variant="brand"
            size="sm"
            icon={<AppIcon name="store" size="sm" />}
          >
            Direct from Growers
          </Badge>
        </div>
        <p className="type-body text-on-surface-variant m-0">
          Fresh farm produce and upcoming harvest pre-bookings listed directly by local farmers.
        </p>
      </div>

      {/* Prominent Search + Mobile Filter Trigger */}
      <div className="flex items-center gap-[var(--space-2)] w-full min-[840px]:w-auto shrink-0">
        <div className="flex-1 min-w-0 min-[840px]:w-[380px] min-[1200px]:w-[420px]">
          <Input
            type="search"
            inputSize="sm"
            aria-label="Search produce, farmer, or crop"
            placeholder="Search produce, farmer, or crop..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            leftElement={<AppIcon name="search" size="sm" />}
            rightElement={
              search ? (
                <IconButton
                  icon="close"
                  size="sm"
                  label="Clear search"
                  onClick={onClearSearch}
                />
              ) : undefined
            }
            className="h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface-container border-outline-variant"
          />
        </div>

        {/* Mobile/Tablet Filter Sheet Toggle (< 840px) */}
        <Button
          type="button"
          variant="outline"
          size="md"
          className="min-[840px]:hidden shrink-0 h-[var(--size-search-h)]"
          leftIcon={<AppIcon name="sliders" size="sm" />}
          onClick={onOpenMobileFilters}
        >
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center h-[18px] min-w-[18px] px-1 rounded-full bg-primary text-on-primary type-caption font-medium tabular-nums">
              {formatNumber(activeFilterCount, 0)}
            </span>
          )}
        </Button>

        {showSavedShortcut && (
          <Link
            to="/dashboard/saved"
            className="inline-flex items-center justify-center gap-[var(--space-1)] h-[var(--size-search-h)] px-[var(--space-3)] rounded-[var(--radius-button)] border border-outline-variant bg-surface text-on-surface hover:border-primary hover:text-primary type-label shrink-0 state focus-ring whitespace-nowrap"
          >
            <AppIcon name="bookmark" size="sm" className="text-primary" />
            <span className="hidden min-[600px]:inline">Saved</span>
          </Link>
        )}
      </div>
    </div>
  </header>
);

export interface MarketplaceCatalogToolbarProps {
  isLoading: boolean;
  total: number;
  selectedCategoryName: string | null;
  search: string;
  locationFilter: string;
  hasGeoCoords: boolean;
  radiusKm: number | null;
  organicOnly: boolean;
  prebookOnly: boolean;
  verifiedFarmerOnly: boolean;
  availability: AvailabilityFilter;
  minPrice: string;
  maxPrice: string;
  minRating: number | null;
  sortBy: SortOption;
  selectedSortLabel: string;
  onSortChange: (val: SortOption) => void;
  onRemoveCategory: () => void;
  onRemoveSearch: () => void;
  onRemoveLocation: () => void;
  onClearGeoLocation: () => void;
  onRemoveOrganic: () => void;
  onRemovePrebook: () => void;
  onRemoveVerifiedFarmer: () => void;
  onRemoveAvailability: () => void;
  onRemovePriceRange: () => void;
  onRemoveMinRating: () => void;
  onClearAll: () => void;
}

export const MarketplaceCatalogToolbar: React.FC<MarketplaceCatalogToolbarProps> = ({
  isLoading,
  total,
  selectedCategoryName,
  search,
  locationFilter,
  hasGeoCoords,
  radiusKm,
  organicOnly,
  prebookOnly,
  verifiedFarmerOnly,
  availability,
  minPrice,
  maxPrice,
  minRating,
  sortBy,
  selectedSortLabel,
  onSortChange,
  onRemoveCategory,
  onRemoveSearch,
  onRemoveLocation,
  onClearGeoLocation,
  onRemoveOrganic,
  onRemovePrebook,
  onRemoveVerifiedFarmer,
  onRemoveAvailability,
  onRemovePriceRange,
  onRemoveMinRating,
  onClearAll,
}) => {
  const trimmedSearch = search.trim();
  const trimmedLocation = locationFilter.trim();
  const hasPriceRange = Boolean(minPrice.trim() || maxPrice.trim());
  const hasActiveFilters = Boolean(
    selectedCategoryName ||
      trimmedSearch ||
      trimmedLocation ||
      hasGeoCoords ||
      organicOnly ||
      prebookOnly ||
      verifiedFarmerOnly ||
      availability ||
      hasPriceRange ||
      minRating !== null
  );

  return (
    <div className="flex flex-col gap-[var(--space-3)] pb-[var(--space-4)]">
      {/* Primary Row: Scope & Result Count (left) + Sort Menu (right) */}
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] min-w-0">
        <div className="flex items-baseline gap-[var(--space-2)] min-w-0">
          <h2 className="type-subtitle text-on-surface m-0 truncate">
            {selectedCategoryName || 'All Produce'}
          </h2>
          <span className="type-body text-on-surface-variant tabular-nums shrink-0">
            {isLoading
              ? 'Loading...'
              : `· ${formatNumber(total, 0)} ${total === 1 ? 'harvest' : 'harvests'}`}
          </span>
        </div>

        {/* Sort Control (>= 600px; on < 600px sort lives inside the filter sheet) */}
        <div className="hidden min-[600px]:flex items-center gap-[var(--space-2)] shrink-0">
          <span className="type-caption text-on-surface-variant">Sort by</span>
          <Menu>
            <MenuTrigger>
              <Button
                type="button"
                variant="outline"
                size="sm"
                rightIcon={
                  <AppIcon
                    name="chevron-down"
                    size="sm"
                    className="transition-transform duration-[var(--motion-fast)] motion-reduce:transition-none group-data-[open=true]:rotate-180"
                  />
                }
                className="group min-w-[168px] justify-between bg-surface border-outline-variant"
              >
                <span className="truncate">{selectedSortLabel}</span>
              </Button>
            </MenuTrigger>
            <MenuContent align="end">
              {SORT_OPTIONS.map((option) => (
                <MenuItem
                  key={option.value}
                  selected={sortBy === option.value}
                  icon={sortBy === option.value ? 'check' : undefined}
                  onClick={() => onSortChange(option.value)}
                >
                  {option.label}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </div>
      </div>

      {/* Active Filter Chips Row (only shown when filters are applied) */}
      {hasActiveFilters && (
        <div
          className="flex flex-wrap items-center gap-[var(--space-2)]"
          aria-label="Active filters"
        >
          {selectedCategoryName && (
            <button
              type="button"
              onClick={onRemoveCategory}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <span>{selectedCategoryName}</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {prebookOnly && (
            <button
              type="button"
              onClick={onRemovePrebook}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <AppIcon name="clock" size="xs" className="text-warning" />
              <span>Pre-Bookable</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {organicOnly && (
            <button
              type="button"
              onClick={onRemoveOrganic}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <AppIcon name="leaf" size="xs" className="text-primary" />
              <span>Organic Only</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {verifiedFarmerOnly && (
            <button
              type="button"
              onClick={onRemoveVerifiedFarmer}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <AppIcon name="shield-check" size="xs" className="text-primary" />
              <span>Verified Farms</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {availability && (
            <button
              type="button"
              onClick={onRemoveAvailability}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <span>{availability === 'in_stock' ? 'In Stock Now' : 'Pre-Book Only'}</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {hasPriceRange && (
            <button
              type="button"
              onClick={onRemovePriceRange}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-surface-container text-on-surface border border-outline-variant type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <span>
                Price: {minPrice.trim() ? `₹${minPrice.trim()}` : '₹0'} – {maxPrice.trim() ? `₹${maxPrice.trim()}` : 'Any'}
              </span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {minRating !== null && (
            <button
              type="button"
              onClick={onRemoveMinRating}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-surface-container text-on-surface border border-outline-variant type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <AppIcon name="star" size="xs" className="text-warning" />
              <span>{minRating}★ &amp; up</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {trimmedLocation && (
            <button
              type="button"
              onClick={onRemoveLocation}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-surface-container text-on-surface border border-outline-variant type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <AppIcon name="map-pin" size="xs" className="text-primary" />
              <span className="max-w-[160px] truncate">{trimmedLocation}</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {hasGeoCoords && (
            <button
              type="button"
              onClick={onClearGeoLocation}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <AppIcon name="map-pin" size="xs" className="text-primary" />
              <span>{radiusKm ? `Within ${formatNumber(radiusKm, 0)} km` : 'Near Me'}</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          {trimmedSearch && (
            <button
              type="button"
              onClick={onRemoveSearch}
              className="inline-flex items-center gap-[var(--space-1)] h-7 px-[var(--space-2)] rounded-[var(--radius-chip)] bg-surface-container text-on-surface border border-outline-variant type-caption font-medium transition-colors state focus-ring cursor-pointer"
            >
              <AppIcon name="search" size="xs" className="text-on-surface-variant" />
              <span className="max-w-[160px] truncate">&ldquo;{trimmedSearch}&rdquo;</span>
              <AppIcon name="close" size="xs" />
            </button>
          )}

          <button
            type="button"
            onClick={onClearAll}
            className="type-caption font-medium text-primary hover:underline px-[var(--space-1)] rounded-[var(--radius-xs)] focus-ring cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
};

export default MarketplaceFilterBar;