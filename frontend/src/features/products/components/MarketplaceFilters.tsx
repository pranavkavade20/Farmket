import React from 'react';
import { Button, Checkbox, Icon } from '@/components/ui';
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
  <div className={cn('flex flex-col gap-[var(--space-6)]', className)}>
    {/* Categories Filter */}
    <div>
      <div className="flex items-center justify-between mb-[var(--space-3)] px-[var(--space-1)]">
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

      <div className="space-y-[var(--space-1)] flex flex-col">
        <button
          type="button"
          onClick={() => onSelectCategory('')}
          aria-pressed={!selectedCategory}
          className={cn(
            'relative flex items-center gap-[var(--space-3)] min-h-[var(--size-control-h)] px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-button)] type-label transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] text-left state focus-ring cursor-pointer',
            !selectedCategory
              ? 'bg-secondary-container text-on-secondary-container'
              : 'text-on-surface-variant hover:text-on-surface'
          )}
        >
          <div
            className={cn(
              'w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 transition-colors',
              !selectedCategory
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface-variant'
            )}
          >
            <Icon name="layers" size="sm" />
          </div>
          <span className="truncate flex-1">All Categories</span>
        </button>

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.slug;
          const catImage = resolveMediaUrl(cat.image);
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              aria-pressed={isSelected}
              className={cn(
                'relative flex items-center gap-[var(--space-3)] min-h-[var(--size-control-h)] px-[var(--space-3)] py-[var(--space-2)] rounded-[var(--radius-button)] type-label transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] text-left state focus-ring cursor-pointer',
                isSelected
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              )}
            >
              <div
                className={cn(
                  'w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 overflow-hidden transition-colors',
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
                  <Icon name="eco" size="sm" />
                )}
              </div>
              <span className="truncate flex-1">{cat.name}</span>
              {typeof cat.product_count === 'number' && (
                <span
                  className={cn(
                    'type-caption px-[var(--space-2)] py-0.5 rounded-[var(--radius-chip)] shrink-0 tabular-nums',
                    isSelected
                      ? 'bg-surface text-on-surface'
                      : 'bg-surface-container text-on-surface-variant'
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
    <div className="pt-[var(--space-4)] border-t border-outline-variant px-[var(--space-1)] space-y-[var(--space-3)]">
      <h3 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider m-0">
        Harvest &amp; Standards
      </h3>
      <Checkbox
        id={`${idPrefix}-prebook-filter`}
        checked={prebookOnly}
        onChange={onTogglePrebook}
        label="Pre-Bookable Harvests"
        description="Reserve growing produce before harvest"
      />
      <Checkbox
        id={`${idPrefix}-organic-filter`}
        checked={organicOnly}
        onChange={onToggleOrganic}
        label="Organic Only"
        description="Produce listed as organically grown"
      />
    </div>

    {/* Clear all active filters */}
    {activeFilterCount > 0 && (
      <div className="pt-[var(--space-2)]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          fullWidth
          onClick={onResetFilters}
          leftIcon={<Icon name="refresh" size="sm" />}
        >
          Reset All Filters ({formatNumber(activeFilterCount, 0)})
        </Button>
      </div>
    )}
  </div>
);

export default MarketplaceFilters;
