import { Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

interface HarvestCountdownCardProps {
  expectedDate: string;
  className?: string;
}

export default function HarvestCountdownCard({
  expectedDate,
  className,
}: HarvestCountdownCardProps) {
  const harvestDate = new Date(expectedDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  harvestDate.setHours(0, 0, 0, 0);

  const diffTime = harvestDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const isPast = diffDays < 0;
  const isToday = diffDays === 0;

  return (
    <div
      className={cn(
        'rounded-[var(--radius-card)] bg-primary-container text-on-primary-container border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)]',
        className
      )}
    >
      <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]">
        <div className="min-w-0">
          <div className="flex items-center gap-[var(--space-2)] mb-[var(--space-2)]">
            <span className="w-7 h-7 rounded-[var(--radius-sm)] bg-primary text-on-primary inline-flex items-center justify-center shrink-0">
              <Icon name="schedule" size="sm" />
            </span>
            <h4 className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-primary-container m-0">
              Expected Harvest
            </h4>
          </div>
          <p className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] tabular-nums text-on-primary-container m-0">
            {isPast ? (
              <span className="inline-flex items-center gap-[var(--space-2)]">
                <Icon name="auto_awesome" className="text-primary" />
                <span>Harvest Ready</span>
              </span>
            ) : isToday ? (
              'Harvesting Today!'
            ) : (
              `${diffDays} ${diffDays === 1 ? 'Day' : 'Days'} Remaining`
            )}
          </p>
        </div>

        <div className="min-[600px]:text-right pt-[var(--space-3)] min-[600px]:pt-0 border-t min-[600px]:border-t-0 border-primary/20 shrink-0">
          <p className="[font:var(--type-caption)] text-on-primary-container flex items-center min-[600px]:justify-end gap-[var(--space-1)] mb-0.5 m-0">
            <Icon name="calendar_month" className="w-3.5 h-3.5" />
            <span>Target Date</span>
          </p>
          <p className="[font:var(--type-label)] text-on-primary-container m-0">
            {harvestDate.toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
        </div>
      </div>
    </div>
  );
}
