import React from 'react';
import { cn } from '@/lib/utils/cn';
import { AppIcon, Skeleton, EmptyState, type AppIconName } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';

export interface ChartCardProps {
  title: string;
  description?: string;
  icon?: AppIconName;
  headerAction?: React.ReactNode;
  footer?: React.ReactNode;
  loading?: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  heightClassName?: string;
  className?: string;
  children: React.ReactNode;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  description,
  icon,
  headerAction,
  footer,
  loading = false,
  isEmpty = false,
  emptyMessage,
  heightClassName = 'h-72 min-[600px]:h-80',
  className,
  children,
}) => {
  const { t } = useI18n();
  const resolvedEmptyMessage =
    emptyMessage ?? t('charts.emptyDefault', 'No data available for this period.');
  return (
    <section
      aria-label={title}
      className={cn(
        'rounded-[var(--radius-card)] border border-outline-variant bg-surface p-[var(--space-4)] min-[600px]:p-[var(--space-6)] min-w-0 flex flex-col gap-[var(--space-5)]',
        className
      )}
    >
      <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)] min-w-0">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-[var(--space-2)] min-w-0">
            {icon && <AppIcon name={icon} size="md" className="text-primary shrink-0" />}
            <h3 className="type-subtitle text-on-surface m-0 truncate">
              {title}
            </h3>
          </div>
          {description && (
            <p className="type-caption text-on-surface-variant m-0">
              {description}
            </p>
          )}
        </div>

        {headerAction && (
          <div className="shrink-0 self-start min-[600px]:self-auto">
            {headerAction}
          </div>
        )}
      </div>

      <div className={cn('w-full min-w-0', heightClassName)}>
        {loading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label={t('charts.loadingAria', { title })}
            className="h-full w-full flex flex-col justify-end gap-[var(--space-2)]"
          >
            <Skeleton rounded="card" className="h-full w-full" />
          </div>
        ) : isEmpty ? (
          <div className="h-full flex items-center justify-center">
            <EmptyState
              icon={<AppIcon name="chart-bar" size="xl" />}
              title={t('charts.emptyTitle', 'No chart data')}
              description={resolvedEmptyMessage}
              size="sm"
              className="border-0 bg-transparent"
            />
          </div>
        ) : (
          children
        )}
      </div>

      {footer && (
        <div className="pt-[var(--space-4)] border-t border-outline-variant flex flex-wrap items-center justify-between gap-[var(--space-2)] type-caption text-on-surface-variant">
          {footer}
        </div>
      )}
    </section>
  );
};

export default ChartCard;
