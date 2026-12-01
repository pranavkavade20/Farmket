import React from 'react';
import { Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

interface HarvestCountdownProps {
  days: number;
  className?: string;
  size?: 'sm' | 'md';
}

export const HarvestCountdown: React.FC<HarvestCountdownProps> = ({
  days,
  className = '',
  size = 'md',
}) => {
  const sizeClass =
    size === 'sm'
      ? 'min-h-6 px-[var(--space-2)] py-0.5 [font:var(--type-caption)] font-medium'
      : 'min-h-[var(--size-chip-h)] px-[var(--space-3)] py-[var(--space-1)] [font:var(--type-label)]';
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-[var(--size-icon-sm)] h-[var(--size-icon-sm)]';

  if (days < 0) {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-[var(--space-1)] rounded-[var(--radius-button)] bg-success-container text-success border border-success/20',
          sizeClass,
          className
        )}
      >
        <Icon name="auto_awesome" className={iconClass} />
        <span>Harvest Ready</span>
      </div>
    );
  }

  if (days === 0) {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-[var(--space-1)] rounded-[var(--radius-button)] bg-warning-container text-warning border border-warning/20',
          sizeClass,
          className
        )}
      >
        <Icon name="error" className={iconClass} />
        <span>Harvest Today</span>
      </div>
    );
  }

  const isUrgent = days <= 3;
  const isSoon = days <= 14;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-[var(--space-1)] rounded-[var(--radius-button)] border',
        isUrgent
          ? 'bg-warning-container text-warning border-warning/20'
          : isSoon
          ? 'bg-primary-container text-on-primary-container border-primary/20'
          : 'bg-surface-container text-on-surface-variant border-outline-variant',
        sizeClass,
        className
      )}
    >
      <Icon
        name="schedule"
        className={cn(
          iconClass,
          !isUrgent && !isSoon && 'text-on-surface-variant'
        )}
      />
      <span>
        Harvest in <strong className="font-medium">{days}</strong> {days === 1 ? 'Day' : 'Days'}
      </span>
    </div>
  );
};

export default HarvestCountdown;
