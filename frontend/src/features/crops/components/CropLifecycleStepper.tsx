import React from 'react';
import type { CropStage } from '@/types/crops';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils/cn';

export interface CropLifecycleStepperProps {
  currentStage: CropStage | string;
  className?: string;
  compact?: boolean;
  variant?: 'stepper' | 'compact' | 'segmented';
}

interface StageDefinition {
  id: CropStage;
  label: string;
  shortLabel: string;
  iconName: IconName;
}

const STAGES: StageDefinition[] = [
  { id: 'PLANTED', label: 'Planted', shortLabel: 'Planted', iconName: 'eco' },
  { id: 'GROWING', label: 'Growing', shortLabel: 'Growing', iconName: 'trending_up' },
  { id: 'NEAR_HARVEST', label: 'Near Harvest', shortLabel: 'Harvest Ready', iconName: 'schedule' },
  { id: 'HARVESTED', label: 'Harvested', shortLabel: 'Done', iconName: 'inventory_2' },
];

export const CropLifecycleStepper: React.FC<CropLifecycleStepperProps> = ({
  currentStage,
  className = '',
  compact = false,
  variant,
}) => {
  const resolvedVariant = variant ?? (compact ? 'compact' : 'stepper');
  const currentIndex = STAGES.findIndex((s) => s.id === currentStage);
  const activeIndex = currentIndex >= 0 ? currentIndex : 0;

  if (resolvedVariant === 'segmented') {
    const activeStage = STAGES[activeIndex] || STAGES[0];
    const pct = Math.round(((activeIndex + 1) / STAGES.length) * 100);

    return (
      <div className={cn('w-full flex flex-col gap-1.5', className)}>
        <div className="flex justify-between items-center gap-2 px-0.5">
          <span className="type-caption font-medium text-on-surface">
            Growth Progress
          </span>
          <span className="type-caption font-medium uppercase tracking-wider text-on-surface-variant tabular-nums">
            {pct}%
          </span>
        </div>

        <div
          className="flex w-full gap-1 h-1.5"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Growth progress"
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
                  <div
                    className={cn(
                      'h-full w-full transition-standard',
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
            <Icon name={activeStage.iconName} size="sm" className="text-primary shrink-0" />
            <span className="type-caption text-on-surface-variant">
              Current:{' '}
              <span className="text-on-surface font-medium">{activeStage.label}</span>
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (resolvedVariant === 'compact') {
    const activeStage = STAGES[activeIndex] || STAGES[0];
    const pct = Math.round(((activeIndex + 1) / STAGES.length) * 100);

    return (
      <div className={cn('space-y-1.5', className)}>
        <div className="flex items-center justify-between gap-2 [font:var(--type-caption)]">
          <div className="flex items-center gap-1.5 font-medium text-on-surface min-w-0">
            <Icon name={activeStage.iconName} size="sm" className="text-primary shrink-0" />
            <span className="truncate">{activeStage.label}</span>
          </div>
          <span className="[font:var(--type-caption)] font-medium text-on-surface-variant tabular-nums shrink-0">
            {pct}%
          </span>
        </div>

        {/* Multi-segment mini bar */}
        <div className="grid grid-cols-4 gap-1 h-1.5 w-full" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          {STAGES.map((s, idx) => {
            const isDone = idx < activeIndex;
            const isCurrent = idx === activeIndex;
            return (
              <div
                key={s.id}
                className={cn(
                  'h-full rounded-[var(--radius-full)] transition-colors',
                  isDone || isCurrent ? 'bg-primary' : 'bg-outline-variant'
                )}
              />
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('w-full', className)}>
      <nav aria-label="Crop Growth Lifecycle" className="w-full">
        <ol className="grid grid-cols-4 w-full">
          {STAGES.map((stage, idx) => {
            const isDone = idx < activeIndex;
            const isCurrent = idx === activeIndex;
            const prevConnected = idx <= activeIndex;
            const nextConnected = idx < activeIndex;

            return (
              <li
                key={stage.id}
                aria-current={isCurrent ? 'step' : undefined}
                className="relative flex flex-col items-center cursor-default min-w-0"
              >
                {idx > 0 && (
                  <div
                    aria-hidden="true"
                    className={cn(
                      'absolute right-1/2 left-0 top-3.5 h-0.5 z-0 transition-colors duration-[var(--motion-normal)]',
                      prevConnected ? 'bg-primary' : 'bg-outline-variant'
                    )}
                  />
                )}
                {idx < STAGES.length - 1 && (
                  <div
                    aria-hidden="true"
                    className={cn(
                      'absolute left-1/2 right-0 top-3.5 h-0.5 z-0 transition-colors duration-[var(--motion-normal)]',
                      nextConnected ? 'bg-primary' : 'bg-outline-variant'
                    )}
                  />
                )}

                <div
                  className={cn(
                    'relative z-10 w-7 h-7 rounded-[var(--radius-full)] flex items-center justify-center transition-colors border-2 [font:var(--type-caption)]',
                    isDone
                      ? 'bg-primary border-primary text-on-primary'
                      : isCurrent
                      ? 'bg-primary-container border-primary text-on-primary-container font-medium'
                      : 'bg-surface-container border-outline text-on-surface-variant'
                  )}
                  title={`${stage.label} stage`}
                >
                  {isDone ? (
                    <Icon name="check" size="sm" />
                  ) : (
                    <Icon name={stage.iconName} size="sm" />
                  )}
                </div>

                <span
                  className={cn(
                    '[font:var(--type-caption)] font-medium mt-1.5 transition-colors text-center leading-tight px-0.5',
                    isCurrent
                      ? 'text-primary'
                      : isDone
                      ? 'text-on-surface'
                      : 'text-on-surface-variant'
                  )}
                >
                  {stage.shortLabel}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
};

export default CropLifecycleStepper;
