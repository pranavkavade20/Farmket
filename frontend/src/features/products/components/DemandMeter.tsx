import { AppIcon, type AppIconName } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format';

interface Props {
  reservationCount: number;
  className?: string;
}

export const DemandMeter = ({ reservationCount, className = '' }: Props) => {
  const { t } = useI18n();
  let demandLabel = t('product.demandLow');
  let toneClass = 'bg-primary-container text-on-primary-container border border-primary/20';
  let iconClass = 'text-primary';
  let iconName: AppIconName = 'trending-up';

  if (reservationCount > 50) {
    demandLabel = t('product.demandHigh');
    toneClass = 'bg-error-container text-on-error-container border border-error/20';
    iconClass = 'text-error';
    iconName = 'flame';
  } else if (reservationCount > 10) {
    demandLabel = t('product.demandMedium');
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
      <AppIcon name={iconName} size="sm" className={iconClass} />
      <span>{demandLabel}</span>
      <span className="type-caption ml-[var(--space-1)]">
        {t('product.reservedCount', { count: formatNumber(reservationCount, 0) })}
      </span>
    </div>
  );
};
