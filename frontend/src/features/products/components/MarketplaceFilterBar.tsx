import React from 'react';
import {
  Badge,
  Button,
  Icon,
  Input,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@/components/ui';
import type { Category } from '@/types';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format';
import {
  SORT_OPTIONS,
  type SortOption,
} from '../utils/marketplaceQuery';

export interface MarketplaceFilterBarProps {
  isLoading: boolean;
  total: number;
  search: string;
  onSearchChange: (val: string) => void;
  onClearSearch: () => void;
  sortBy: SortOption;
  onSortChange: (val: SortOption) => void;
  selectedSortLabel: string;
  activeFilterCount: number;
  onOpenMobileFilters: () => void;
  categories: Category[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  prebookOnly: boolean;
  onTogglePrebook: (checked: boolean) => void;
  organicOnly: boolean;
  onToggleOrganic: (checked: boolean) => void;
}

export const MarketplaceFilterBar: React.FC<MarketplaceFilterBarProps> = ({
  isLoading,
  total,
  search,
  onSearchChange,
  onClearSearch,
  sortBy,
  onSortChange,
  selectedSortLabel,
  activeFilterCount,
  onOpenMobileFilters,
  categories,
  selectedCategory,
  onSelectCategory,
  prebookOnly,
  onTogglePrebook,
  organicOnly,
  onToggleOrganic,
}) => (
  <>
    {/* Discovery Header & Search/Sort Controls */}
    <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-end justify-between gap-[var(--space-4)] pb-[var(--space-4)] border-b border-outline-variant min-w-0">
      <div className="space-y-[var(--space-2)] max-w-2xl min-w-0">
        <Badge
          variant="brand"
          size="md"
          icon={<Icon name="storefront" size="sm" />}
        >
          Direct Farm Marketplace
        </Badge>
        <h1 className="type-headline min-[600px]:type-display text-on-surface m-0">
          Explore Fresh Harvests
        </h1>
        <p className="type-body text-on-surface-variant m-0 tabular-nums">
          {isLoading
            ? 'Loading farm harvest catalog...'
            : `${formatNumber(total, 0)} active harvest${total !== 1 ? 's' : ''} listed directly by growers`}
        </p>
      </div>

      {/* Global Search, Sort & Filter Controls */}
      <div className="flex flex-wrap min-[600px]:flex-nowrap items-center gap-[var(--space-3)] w-full min-[840px]:w-auto">
        <div className="flex-1 min-w-0 min-[840px]:w-80">
          <Input
            type="search"
            inputSize="sm"
            aria-label="Search produce, farmer, or crop"
            placeholder="Search produce, farmer, crop..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            leftElement={<Icon name="search" size="sm" />}
            rightElement={
              search ? (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="relative h-8 w-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface state focus-ring cursor-pointer"
                  aria-label="Clear search"
                >
                  <Icon name="close" size="sm" />
                </button>
              ) : undefined
            }
            className="h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface-container border-outline-variant"
          />
        </div>

        {/* Sort Menu (>= 600px) */}
        <div className="hidden min-[600px]:block shrink-0">
          <Menu>
            <MenuTrigger>
              <Button
                type="button"
                variant="outline"
                size="lg"
                rightIcon={<Icon name="expand_more" size="sm" />}
                className="min-w-[180px] justify-between"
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

        {/* Mobile/Medium Filter Sheet Toggle (< 840px) */}
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="min-[840px]:hidden shrink-0"
          leftIcon={<Icon name="tune" size="sm" />}
          onClick={onOpenMobileFilters}
        >
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center h-[18px] min-w-[18px] px-1 rounded-full bg-primary text-on-primary type-caption font-medium tabular-nums">
              {formatNumber(activeFilterCount, 0)}
            </span>
          )}
        </Button>
      </div>
    </div>

    {/* Horizontal Quick Filter Chips Bar */}
    <div
      className="flex items-center gap-[var(--space-2)] overflow-x-auto pb-[var(--space-1)] custom-scrollbar"
      role="region"
      aria-label="Quick category and attribute filters"
    >
      <button
        type="button"
        onClick={() => onSelectCategory('')}
        aria-pressed={!selectedCategory}
        className={cn(
          'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] type-label whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
          !selectedCategory
            ? 'bg-secondary-container text-on-secondary-container border-transparent'
            : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
        )}
      >
        {!selectedCategory && <Icon name="check" size="sm" />}
        <span>All Produce</span>
      </button>

      <button
        type="button"
        onClick={() => onTogglePrebook(!prebookOnly)}
        aria-pressed={prebookOnly}
        className={cn(
          'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] type-label whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
          prebookOnly
            ? 'bg-secondary-container text-on-secondary-container border-transparent'
            : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
        )}
      >
        <Icon
          name={prebookOnly ? 'check' : 'schedule'}
          size="sm"
          className={prebookOnly ? undefined : 'text-warning'}
        />
        <span>Pre-Bookable Harvests</span>
      </button>

      <button
        type="button"
        onClick={() => onToggleOrganic(!organicOnly)}
        aria-pressed={organicOnly}
        className={cn(
          'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] type-label whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
          organicOnly
            ? 'bg-secondary-container text-on-secondary-container border-transparent'
            : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
        )}
      >
        <Icon
          name={organicOnly ? 'check' : 'eco'}
          size="sm"
          className={organicOnly ? undefined : 'text-primary'}
        />
        <span>Organic</span>
      </button>

      {categories.length > 0 && (
        <div className="h-4 w-px bg-outline-variant shrink-0 mx-[var(--space-1)]" />
      )}

      {categories.map((cat) => {
        const isSelected = selectedCategory === cat.slug;
        return (
          <button
            key={cat.slug}
            type="button"
            onClick={() => onSelectCategory(cat.slug)}
            aria-pressed={isSelected}
            className={cn(
              'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] type-label whitespace-nowrap shrink-0 border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
              isSelected
                ? 'bg-secondary-container text-on-secondary-container border-transparent'
                : 'border-outline bg-surface text-on-surface-variant hover:text-on-surface'
            )}
          >
            {isSelected && <Icon name="check" size="sm" />}
            <span>{cat.name}</span>
            {typeof cat.product_count === 'number' && (
              <span
                className={cn(
                  'type-caption px-[var(--space-1)] rounded-[var(--radius-xs)] tabular-nums',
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
  </>
);

export default MarketplaceFilterBar;
