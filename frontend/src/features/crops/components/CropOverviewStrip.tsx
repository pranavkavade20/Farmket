import React from 'react';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils';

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
  const { t } = useI18n();
  const items = [
    {
      id: 'GROWING',
      label: t('cropPlanning.stripGrowing'),
      count: analytics.growing,
      unit: t('cropPlanning.cropWord', { count: analytics.growing }),
      icon: 'leaf' as const,
      iconBoxClass: 'bg-primary-container text-on-primary-container',
      activeCardClass: 'bg-primary-container/35 border-primary',
      badge: t('cropPlanning.badgeInSoil'),
    },
    {
      id: 'HARVEST_SOON',
      label: t('cropPlanning.stripHarvestSoon'),
      count: analytics.harvestSoon,
      unit: t('cropPlanning.cropWord', { count: analytics.harvestSoon }),
      icon: 'clock' as const,
      iconBoxClass: 'bg-warning-container text-warning',
      activeCardClass: 'bg-warning-container/40 border-warning',
      badge: t('cropPlanning.badgeLt14Days'),
    },
    {
      id: 'READY_TO_SELL',
      label: t('cropPlanning.stripReadyToSell'),
      count: analytics.readyToSell,
      unit: t('cropPlanning.cropWord', { count: analytics.readyToSell }),
      icon: 'store' as const,
      iconBoxClass: 'bg-secondary-container text-on-secondary-container',
      activeCardClass: 'bg-secondary-container/50 border-primary',
      badge: t('cropPlanning.badgeAvailStock'),
    },
    {
      id: 'HARVESTED',
      label: t('cropPlanning.stripCompleted'),
      count: analytics.completed,
      unit: t('cropPlanning.cycleWord', { count: analytics.completed }),
      icon: 'check-circle' as const,
      iconBoxClass: 'bg-success-container text-success',
      activeCardClass: 'bg-success-container/35 border-success',
      badge: t('crops.harvested'),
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
              className={cn(
                'group w-full text-left p-3.5 min-[600px]:p-4 rounded-[var(--radius-card)] border transition-colors state focus-ring cursor-pointer',
                isSelected
                  ? item.activeCardClass
                  : 'bg-surface border-outline-variant hover:border-outline'
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div
                  className={cn(
                    'w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center shrink-0',
                    item.iconBoxClass
                  )}
                >
                  <AppIcon name={item.icon} size="md" />
                </div>
                <span className="type-caption font-medium text-on-surface-variant bg-surface-container px-2.5 py-0.5 rounded-full border border-outline-variant group-hover:text-on-surface transition-colors text-right leading-tight">
                  {item.badge}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="type-kpi text-on-surface tabular-nums">
                  {item.count}
                </span>
                <span className="type-caption font-medium text-on-surface-variant">
                  {item.unit}
                </span>
              </div>

              <p className="type-label text-on-surface-variant mt-1 group-hover:text-on-surface transition-colors truncate">
                {item.label}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
