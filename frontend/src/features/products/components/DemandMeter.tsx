import { Icon, type IconName } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format';

interface Props {
  reservationCount: number;
  className?: string;
}

export const DemandMeter = ({ reservationCount, className = '' }: Props) => {
  let demandLevel = 'Low';
  let toneClass = 'bg-primary-container text-on-primary-container border border-primary/20';
  let iconClass = 'text-primary';
  let iconName: IconName = 'trending_up';

  if (reservationCount > 50) {
    demandLevel = 'High';
    toneClass = 'bg-error-container text-on-error-container border border-error/20';
    iconClass = 'text-error';
    iconName = 'local_fire_department';
  } else if (reservationCount > 10) {
    demandLevel = 'Medium';
    toneClass = 'bg-warning-container text-on-warning-container border border-warning/20';
    iconClass = 'text-warning';
  }

  return (
    <div
      className={cn(
        'inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-chip-h)] px-[var(--space-3)] py-[var(--space-1)] rounded-[var(--radius-button)] type-label tabular-nums',
        toneClass,
        className
      )}
    >
      <Icon name={iconName} size="sm" className={iconClass} />
      <span>{demandLevel} Demand</span>
      <span className="type-caption ml-[var(--space-1)]">
        ({formatNumber(reservationCount, 0)} reserved)
      </span>
    </div>
  );
};
