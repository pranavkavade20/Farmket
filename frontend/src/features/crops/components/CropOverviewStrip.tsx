import React from 'react';
import { Icon } from '@/components/ui';

interface CropOverviewStripProps {
  analytics: {
    total: number;
    growing: number;
    harvestSoon: number;
    readyToSell: number;
    completed: number;
  };
  activeFilter: string;
  onSelectFilter: (filter: string) => void;
}

export const CropOverviewStrip: React.FC<CropOverviewStripProps> = ({
  analytics,
  activeFilter,
  onSelectFilter,
}) => {
  const items = [
    {
      id: 'GROWING',
      label: 'Actively Growing',
      count: analytics.growing,
      unit: analytics.growing === 1 ? 'crop' : 'crops',
      icon: 'eco' as const,
      iconBoxClass: 'bg-primary-container text-on-primary-container',
      activeCardClass: 'bg-primary-container/35 border-primary',
      badge: 'In Soil',
    },
    {
      id: 'HARVEST_SOON',
      label: 'Harvest Soon',
      count: analytics.harvestSoon,
      unit: analytics.harvestSoon === 1 ? 'crop' : 'crops',
      icon: 'schedule' as const,
      iconBoxClass: 'bg-warning-container text-warning',
      activeCardClass: 'bg-warning-container/40 border-warning',
      badge: '< 14 days',
    },
    {
      id: 'READY_TO_SELL',
      label: 'Ready to Sell',
      count: analytics.readyToSell,
      unit: analytics.readyToSell === 1 ? 'crop' : 'crops',
      icon: 'storefront' as const,
      iconBoxClass: 'bg-secondary-container text-on-secondary-container',
      activeCardClass: 'bg-secondary-container/50 border-primary',
      badge: 'Available Stock',
    },
    {
      id: 'HARVESTED',
      label: 'Completed',
      count: analytics.completed,
      unit: analytics.completed === 1 ? 'cycle' : 'cycles',
      icon: 'check_circle' as const,
      iconBoxClass: 'bg-success-container text-success',
      activeCardClass: 'bg-success-container/35 border-success',
      badge: 'Harvested',
    },
  ];

  return (
    <div className="w-full">
      <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-3 min-[600px]:gap-4">
        {items.map((item) => {
          const isSelected = activeFilter === item.id;

          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectFilter(isSelected ? 'ALL' : item.id)}
              className={`group w-full text-left p-3.5 min-[600px]:p-4 rounded-[var(--radius-card)] border transition-colors state focus-ring cursor-pointer ${
                isSelected
                  ? item.activeCardClass
                  : 'bg-surface border-outline-variant hover:border-outline'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div
                  className={`w-9 h-9 rounded-[var(--radius-md)] ${item.iconBoxClass} flex items-center justify-center shrink-0`}
                >
                  <Icon name={item.icon} size="md" aria-hidden="true" />
                </div>
                <span className="[font:var(--type-caption)] font-medium text-on-surface-variant bg-surface-container px-2.5 py-0.5 rounded-full border border-outline-variant group-hover:text-on-surface transition-colors text-right leading-tight">
                  {item.badge}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="text-[length:var(--type-headline-size)] min-[600px]:text-[length:var(--type-display-size)] leading-none font-bold text-on-surface tabular-nums">
                  {item.count}
                </span>
                <span className="[font:var(--type-caption)] font-medium text-on-surface-variant">
                  {item.unit}
                </span>
              </div>

              <p className="[font:var(--type-label)] text-on-surface-variant mt-1 group-hover:text-on-surface transition-colors truncate">
                {item.label}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
