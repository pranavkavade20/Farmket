import { Icon, type IconName } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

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
    toneClass = 'bg-error-container text-on-surface border border-error/20';
    iconClass = 'text-error';
    iconName = 'local_fire_department';
  } else if (reservationCount > 10) {
    demandLevel = 'Medium';
    toneClass = 'bg-warning-container text-on-surface border border-warning/20';
    iconClass = 'text-warning';
  }

  return (
    <div
      className={cn(
        'inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-chip-h)] px-[var(--space-3)] py-[var(--space-1)] rounded-[var(--radius-button)] [font:var(--type-label)]',
        toneClass,
        className
      )}
    >
      <Icon name={iconName} size="sm" className={iconClass} />
      <span>{demandLevel} Demand</span>
      <span className="[font:var(--type-caption)] ml-[var(--space-1)]">
        ({reservationCount} reserved)
      </span>
    </div>
  );
};
