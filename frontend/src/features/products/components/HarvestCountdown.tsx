import React from 'react';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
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
  const { t, plural } = useI18n();
  const sizeClass =
    size === 'sm'
      ? 'min-h-6 px-[var(--space-2)] py-0.5 type-caption font-medium'
      : 'min-h-[var(--size-chip-h)] px-[var(--space-3)] py-[var(--space-1)] type-label';
  const iconClass =
    size === 'sm' ? 'w-3.5 h-3.5' : 'w-[var(--size-icon-sm)] h-[var(--size-icon-sm)]';

  if (days < 0) {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-[var(--space-1)] rounded-[var(--radius-button)] bg-success-container text-success border border-success/20',
          sizeClass,
          className
        )}
      >
        <AppIcon name="sparkles" className={iconClass} />
        <span>{t('product.harvestReadyBadge')}</span>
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
        <AppIcon name="alert-circle" className={iconClass} />
        <span>{t('product.harvestTodayBadge')}</span>
      </div>
    );
  }

  const isUrgent = days <= 3;
  const isSoon = days <= 14;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-[var(--space-1)] rounded-[var(--radius-button)] border tabular-nums',
        isUrgent
          ? 'bg-warning-container text-warning border-warning/20'
          : isSoon
            ? 'bg-primary-container text-on-primary-container border-primary/20'
            : 'bg-surface-container text-on-surface-variant border-outline-variant',
        sizeClass,
        className
      )}
    >
      <AppIcon
        name="clock"
        className={cn(
          iconClass,
          !isUrgent && !isSoon && 'text-on-surface-variant'
        )}
      />
      <span>{plural('product.harvestInDays', days)}</span>
    </div>
  );
};

export default HarvestCountdown;
