import React from 'react';
import { AppIcon, Button, Checkbox } from '@/components/ui';
import type { Category } from '@/types';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';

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
  activeFilterCount,
  onResetFilters,
}) => (
  <div className={cn('flex flex-col gap-[var(--space-5)]', className)}>
    {/* Categories Filter */}
    <div>
      <div className="flex items-center justify-between mb-[var(--space-2)] px-[var(--space-2)]">
        <h3 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider m-0">
          Categories
        </h3>
        {selectedCategory && (
          <button
            type="button"
            onClick={() => onSelectCategory('')}
            className="type-caption font-medium text-primary hover:underline rounded-[var(--radius-xs)] focus-ring cursor-pointer"
          >
            Reset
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
          <span className="truncate flex-1">All Categories</span>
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
        Harvest &amp; Standards
      </h3>
      <Checkbox
        id={`${idPrefix}-prebook-filter`}
        checked={prebookOnly}
        onChange={onTogglePrebook}
        label="Pre-Bookable Harvests"
        description="Reserve produce before harvest"
      />
      <Checkbox
        id={`${idPrefix}-organic-filter`}
        checked={organicOnly}
        onChange={onToggleOrganic}
        label="Organic Only"
        description="Organically grown produce"
      />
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
          Reset Filters ({formatNumber(activeFilterCount, 0)})
        </Button>
      </div>
    )}
  </div>
);

export default MarketplaceFilters;