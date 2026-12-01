import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { CropStage } from '@/types/crops';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';

interface SegmentedProgressProps {
  currentStage: CropStage | string;
  className?: string;
}

const STAGES: { id: CropStage; label: string; iconName: IconName }[] = [
  { id: 'PLANTED', label: 'Planted', iconName: 'eco' },
  { id: 'GROWING', label: 'Growing', iconName: 'trending_up' },
  { id: 'NEAR_HARVEST', label: 'Near Harvest', iconName: 'schedule' },
  { id: 'HARVESTED', label: 'Harvested', iconName: 'inventory_2' },
];

export const SegmentedProgress: React.FC<SegmentedProgressProps> = ({ currentStage, className = '' }) => {
  const prefersReducedMotion = useReducedMotion();
  const currentIndex = STAGES.findIndex((s) => s.id === currentStage);
  const activeIndex = currentIndex >= 0 ? currentIndex : 0;
  const pct = Math.round(((activeIndex + 1) / STAGES.length) * 100);

  return (
    <div className={cn('w-full flex flex-col gap-1.5', className)}>
      <div className="flex justify-between items-center gap-2 px-0.5">
        <span className="[font:var(--type-caption)] font-medium text-on-surface">
          Growth Progress
        </span>
        <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant tabular-nums">
          {pct}%
        </span>
      </div>

      <div
        className="flex w-full gap-1 h-1.5"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {STAGES.map((stage, idx) => {
          const isCompleted = idx <= activeIndex;
          const isActive = idx === activeIndex;

          return (
            <div
              key={stage.id}
              className="relative flex-1 rounded-[var(--radius-full)] overflow-hidden bg-surface-variant border border-outline-variant"
            >
              {isCompleted && (
                <motion.div
                  initial={prefersReducedMotion ? false : { width: 0 }}
                  animate={{ width: '100%' }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.6, ease: 'easeOut', delay: idx * 0.1 }
                  }
                  className={cn(
                    'absolute inset-0 h-full',
                    isActive ? 'bg-primary' : 'bg-primary/50'
                  )}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-between items-center px-0.5 mt-0.5">
        <div className="flex gap-1.5 items-center">
          <Icon name={STAGES[activeIndex].iconName} size="sm" className="text-primary shrink-0" />
          <span className="[font:var(--type-caption)] text-on-surface-variant">
            Current:{' '}
            <span className="text-on-surface font-medium">{STAGES[activeIndex].label}</span>
          </span>
        </div>
      </div>
    </div>
  );
};
