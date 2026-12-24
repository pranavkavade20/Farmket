import React from 'react';
import { AppIcon, Button, Checkbox, Input } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import type { Category } from '@/types';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';
import { RADIUS_OPTIONS, type AvailabilityFilter } from '../utils/marketplaceQuery';

export interface MarketplaceFiltersProps {
  idPrefix: string;
  className?: string;
  categories: Category[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  organicOnly: boolean;
  onToggleOrganic: (checked: boolean) => void;
  prebookOnly: boolean;
  onTogglePrebook: (checked: boolean) => void;
  verifiedFarmerOnly: boolean;
  onToggleVerifiedFarmer: (checked: boolean) => void;
  availability: AvailabilityFilter;
  onAvailabilityChange: (val: AvailabilityFilter) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
  minRating: number | null;
  onMinRatingChange: (val: number | null) => void;
  locationFilter: string;
  onLocationFilterChange: (value: string) => void;
  hasGeoCoords: boolean;
  isLocating: boolean;
  radiusKm: number | null;
  onRadiusChange: (radius: number | null) => void;
  onUseMyLocation: () => void;
  onClearGeoLocation: () => void;
  activeFilterCount: number;
  onResetFilters: () => void;
}

export const MarketplaceFilters: React.FC<MarketplaceFiltersProps> = ({
  idPrefix,
  className,
  categories,
  selectedCategory,
  onSelectCategory,
  organicOnly,
  onToggleOrganic,
  prebookOnly,
  onTogglePrebook,
  verifiedFarmerOnly,
  onToggleVerifiedFarmer,
  availability,
  onAvailabilityChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  minRating,
  onMinRatingChange,
  locationFilter,
  onLocationFilterChange,
  hasGeoCoords,
  isLocating,
  radiusKm,
  onRadiusChange,
  onUseMyLocation,
  onClearGeoLocation,
  activeFilterCount,
  onResetFilters,
}) => {
  const { t } = useI18n();
  return (
    <div className={cn('flex flex-col gap-[var(--space-5)]', className)}>
      {/* Categories Filter */}
      <div>
        <div className="flex items-center justify-between mb-[var(--space-2)] px-[var(--space-2)]">
          <h3 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider m-0">
            {t('marketplace.categories')}
          </h3>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => onSelectCategory('')}
              className="type-caption font-medium text-primary hover:underline rounded-[var(--radius-xs)] focus-ring cursor-pointer"
            >
              {t('common.reset')}
            </button>
          )}
        </div>

        <div className="space-y-0.5 flex flex-col">
          <button
            type="button"
            onClick={() => onSelectCategory('')}
            aria-pressed={!selectedCategory}
            className={cn(
              'relative flex items-center gap-[var(--space-2)] min-h-9 px-[var(--space-2)] py-1.5 rounded-[var(--radius-button)] type-label transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] text-left state focus-ring cursor-pointer',
              !selectedCategory
                ? 'bg-secondary-container text-on-secondary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <div
              className={cn(
                'w-6 h-6 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 transition-colors',
                !selectedCategory
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container text-on-surface-variant'
              )}
            >
              <AppIcon name="layers" size="sm" />
            </div>
            <span className="truncate flex-1">{t('marketplace.allCategories')}</span>
          </button>

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.slug;
          const isEmpty = cat.product_count === 0 && !isSelected;
          const catImage = resolveMediaUrl(cat.image);
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              aria-pressed={isSelected}
              className={cn(
                'relative flex items-center gap-[var(--space-2)] min-h-9 px-[var(--space-2)] py-1.5 rounded-[var(--radius-button)] type-label transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] text-left state focus-ring cursor-pointer',
                isSelected
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:text-on-surface',
                isEmpty && 'opacity-50'
              )}
            >
              <div
                className={cn(
                  'w-6 h-6 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 overflow-hidden transition-colors',
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface-variant'
                )}
              >
                {catImage ? (
                  <img
                    src={catImage}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <AppIcon name="leaf" size="sm" />
                )}
              </div>
              <span className="truncate flex-1">{cat.name}</span>
              {typeof cat.product_count === 'number' && (
                <span
                  className={cn(
                    'type-caption shrink-0 tabular-nums',
                    isSelected
                      ? 'text-on-secondary-container font-medium'
                      : 'text-on-surface-variant'
                  )}
                >
                  {formatNumber(cat.product_count, 0)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>

    {/* Quality & Certification */}
    <div className="pt-[var(--space-4)] border-t border-outline-variant px-[var(--space-2)] space-y-[var(--space-3)]">
      <h3 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider m-0">
        {t('marketplace.harvestStandards')}
      </h3>
      <Checkbox
        id={`${idPrefix}-prebook-filter`}
        checked={prebookOnly}
        onChange={onTogglePrebook}
        label={t('marketplace.prebookableHarvests')}
        description={t('marketplace.prebookableFilterDesc')}
      />
      <Checkbox
        id={`${idPrefix}-organic-filter`}
        checked={organicOnly}
        onChange={onToggleOrganic}
        label={t('marketplace.organicOnly')}
        description={t('marketplace.organicFilterDesc')}
      />
      <Checkbox
        id={`${idPrefix}-verified-farmer-filter`}
        checked={verifiedFarmerOnly}
        onChange={onToggleVerifiedFarmer}
        label={t('marketplace.verifiedFarmsOnly')}
        description={t('marketplace.verifiedFarmsDesc')}
      />

      <div className="space-y-1.5 pt-1">
        <span className="type-caption text-on-surface-variant block">
          {t('marketplace.availability')}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {([
            { label: t('common.all'), value: '' },
            { label: t('marketplace.inStock'), value: 'in_stock' },
            { label: t('marketplace.preBook'), value: 'prebook' },
          ] as { label: string; value: AvailabilityFilter }[]).map((opt) => {
            const selected = availability === opt.value;
            return (
              <button
                key={opt.value || 'all'}
                type="button"
                onClick={() => onAvailabilityChange(opt.value)}
                aria-pressed={selected}
                className={cn(
                  'px-2.5 py-1 rounded-[var(--radius-chip)] type-caption font-medium border transition-colors state focus-ring cursor-pointer',
                  selected
                    ? 'bg-secondary-container text-on-secondary-container border-primary'
                    : 'bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface'
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>

    {/* Price & Rating */}
    <div className="pt-[var(--space-4)] border-t border-outline-variant px-[var(--space-2)] space-y-[var(--space-3)]">
      <h3 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider m-0">
        {t('marketplace.priceAndRating')}
      </h3>
      <div className="grid grid-cols-2 gap-2">
        <Input
          id={`${idPrefix}-min-price`}
          type="number"
          min="0"
          inputSize="sm"
          aria-label={t('marketplace.minPrice')}
          placeholder={t('marketplace.minPricePlaceholder')}
          value={minPrice}
          onChange={(e) => onMinPriceChange(e.target.value)}
        />
        <Input
          id={`${idPrefix}-max-price`}
          type="number"
          min="0"
          inputSize="sm"
          aria-label={t('marketplace.maxPrice')}
          placeholder={t('marketplace.maxPricePlaceholder')}
          value={maxPrice}
          onChange={(e) => onMaxPriceChange(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <span className="type-caption text-on-surface-variant block">
          {t('marketplace.minRating')}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {([
            { label: t('common.any'), value: null },
            { label: t('marketplace.ratingUp', { rating: 4 }), value: 4 },
            { label: t('marketplace.ratingUp', { rating: 3 }), value: 3 },
          ] as { label: string; value: number | null }[]).map((opt) => {
            const selected = minRating === opt.value;
            return (
              <button
                key={opt.value ?? 'any'}
                type="button"
                onClick={() => onMinRatingChange(opt.value)}
                aria-pressed={selected}
                className={cn(
                  'px-2.5 py-1 rounded-[var(--radius-chip)] type-caption font-medium border transition-colors state focus-ring cursor-pointer',
                  selected
                    ? 'bg-secondary-container text-on-secondary-container border-primary'
                    : 'bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface'
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>

    {/* Location & Distance */}
    <div className="pt-[var(--space-4)] border-t border-outline-variant px-[var(--space-2)] space-y-[var(--space-3)]">
      <div className="flex items-center justify-between gap-2">
        <h3 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider m-0">
          {t('marketplace.locationAndDistance')}
        </h3>
        {(hasGeoCoords || locationFilter.trim()) && (
          <button
            type="button"
            onClick={() => {
              onLocationFilterChange('');
              onClearGeoLocation();
            }}
            className="type-caption font-medium text-primary hover:underline rounded-[var(--radius-xs)] focus-ring cursor-pointer"
          >
            {t('common.clear')}
          </button>
        )}
      </div>

      <Input
        id={`${idPrefix}-location-filter`}
        type="text"
        inputSize="sm"
        aria-label={t('marketplace.locationAria')}
        placeholder={t('marketplace.locationPlaceholder')}
        value={locationFilter}
        onChange={(e) => onLocationFilterChange(e.target.value)}
        leftElement={<AppIcon name="map-pin" size="sm" />}
      />

      <Button
        type="button"
        variant={hasGeoCoords ? 'tonal' : 'outline'}
        size="sm"
        fullWidth
        isLoading={isLocating}
        onClick={hasGeoCoords ? onClearGeoLocation : onUseMyLocation}
        leftIcon={<AppIcon name="map-pin" size="sm" />}
      >
        {hasGeoCoords ? t('marketplace.gpsActiveClear') : t('marketplace.useMyLocation')}
      </Button>

      {hasGeoCoords && (
        <div className="space-y-1.5">
          <span className="type-caption text-on-surface-variant block">
            {t('marketplace.withinRadius')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {RADIUS_OPTIONS.map((opt) => {
              const selected = radiusKm === opt.value;
              return (
                <button
                  key={opt.value ?? 'any'}
                  type="button"
                  onClick={() => onRadiusChange(opt.value)}
                  aria-pressed={selected}
                  className={cn(
                    'px-2.5 py-1 rounded-[var(--radius-chip)] type-caption font-medium border transition-colors state focus-ring cursor-pointer',
                    selected
                      ? 'bg-secondary-container text-on-secondary-container border-primary'
                      : 'bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface'
                  )}
                >
                  {opt.value === null ? t(opt.labelKey) : t(opt.labelKey, { km: opt.value })}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>

    {/* Clear all active filters */}
    {activeFilterCount > 0 && (
      <div className="pt-[var(--space-1)]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          fullWidth
          onClick={onResetFilters}
          leftIcon={<AppIcon name="refresh" size="sm" />}
        >
          {t('marketplace.resetFiltersCount', { count: formatNumber(activeFilterCount, 0) })}
        </Button>
      </div>
    )}
  </div>
  );
};

export default MarketplaceFilters;