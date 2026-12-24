import React from 'react';
import { AppIcon, IconButton, Input } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';

export interface FilterTabOption<T extends string> {
  key: T;
  label: string;
  count: number;
}

export interface OrdersFilterBarProps<T extends string> {
  tabs: FilterTabOption<T>[];
  activeTab: T;
  onTabChange: (tab: T) => void;
  tabListLabel: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  searchAriaLabel: string;
}

/**
 * Unified horizontal status filter chips + pill Input search bar used across
 * Orders and Pre-Bookings management pages.
 */
export function OrdersFilterBar<T extends string>({
  tabs,
  activeTab,
  onTabChange,
  tabListLabel,
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel,
}: OrdersFilterBarProps<T>) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-center justify-between gap-[var(--space-3)]">
      <div
        role="tablist"
        aria-label={tabListLabel}
        className="flex items-center gap-[var(--space-2)] overflow-x-auto py-[var(--space-1)] custom-scrollbar select-none min-w-0"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.key)}
              className={cn(
                'relative inline-flex items-center gap-[var(--space-2)] h-[var(--size-chip-h)] px-[var(--space-3)] rounded-[var(--radius-chip)] type-label whitespace-nowrap shrink-0 border transition-standard state focus-ring touch-target cursor-pointer',
                isActive
                  ? 'bg-secondary-container text-on-secondary-container border-transparent'
                  : 'bg-surface text-on-surface-variant border-outline hover:text-on-surface'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'type-caption inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-full font-medium tabular-nums',
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-variant text-on-surface-variant'
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="w-full min-[840px]:w-80 shrink-0">
        <Input
          inputSize="md"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchAriaLabel}
          leftElement={<AppIcon name="search" size="sm" />}
          rightElement={
            searchQuery ? (
              <IconButton
                icon="close"
                label={t('common.clearSearchAria', 'Clear search')}
                onClick={() => onSearchChange('')}
                className="h-8 w-8"
              />
            ) : undefined
          }
          className="h-[var(--size-search-h)] rounded-[var(--radius-search)] bg-surface-container"
        />
      </div>
    </div>
  );
}
