import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Badge } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR, formatNumber } from '@/lib/utils/format';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';

export const SearchInterfaceMock = ({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) => {
  const { t, locale } = useI18n();
  const prefersReducedMotion = useReducedMotion();
  const queryText = t('about.mockSearchQuery');

  const sampleListings = [
    {
      farm: t('about.mockFarmGreenValley'),
      meta: t('about.mockMetaReady', {
        price: formatCurrencyINR(40, { locale }),
        qty: formatNumber(500, 0),
      }),
      status: t('about.mockStageHarvesting'),
      highlight: true,
    },
    {
      farm: t('about.mockFarmSahyadri'),
      meta: t('about.mockMetaOrganic', {
        price: formatCurrencyINR(38, { locale }),
      }),
      status: t('about.mockStatusAvailable'),
      highlight: false,
    },
  ];

  return (
    <motion.div
      style={style}
      aria-label={t('about.mockSearchAria')}
      className={cn(
        'w-full max-w-2xl min-w-0 overflow-hidden rounded-[var(--radius-panel)] border border-outline-variant bg-surface text-on-surface shadow-e1',
        className
      )}
    >
      {/* Search Input Area */}
      <div className="flex items-center gap-[var(--space-2)] min-[600px]:gap-[var(--space-3)] border-b border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-4)]">
        <AppIcon name="search" size="sm" className="shrink-0 text-on-surface-variant" />
        <div className="min-w-0 flex-1">
          <p className="truncate type-body min-[600px]:type-body-large text-on-surface">
            {queryText}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-[var(--space-2)]">
          <div className="hidden min-[600px]:inline-flex h-[var(--size-chip-h)] items-center gap-[var(--space-1)] rounded-[var(--radius-chip)] border border-outline-variant bg-surface px-[var(--space-2)] type-caption font-medium text-on-surface-variant">
            <AppIcon name="sliders" size="xs" />
            <span>{t('about.mockOrganic')}</span>
          </div>
          <span className="inline-flex h-[var(--size-chip-h)] items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface px-[var(--space-2)] type-label-small text-on-surface-variant">
            {t('about.mockPreview')}
          </span>
        </div>
      </div>

      {/* Results Area */}
      <div className="flex flex-col gap-[var(--space-4)] bg-background p-[var(--space-4)]">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : {
                  duration: MOTION_DURATION.fast,
                  delay: 0.08,
                  ease: MOTION_EASE.standard,
                }
          }
          className="flex items-start gap-[var(--space-3)] rounded-[var(--radius-card)] border border-primary/25 bg-primary-container/40 p-[var(--space-3)]"
        >
          <AppIcon name="leaf" size="sm" className="mt-0.5 shrink-0 text-primary" />
          <div className="flex min-w-0 flex-col gap-[var(--space-1)]">
            <span className="type-label text-primary">
              {t('about.mockMatchesTitle')}
            </span>
            <span className="type-caption text-on-surface-variant">
              {t('about.mockMatchesDesc', { query: queryText })}
            </span>
          </div>
        </motion.div>

        {/* Preview Result Rows */}
        <div className="flex flex-col gap-[var(--space-2)]">
          {sampleListings.map((item, i) => (
            <motion.div
              key={item.farm}
              initial={prefersReducedMotion ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      duration: MOTION_DURATION.fast,
                      delay: 0.12 + i * 0.05,
                      ease: MOTION_EASE.standard,
                    }
              }
              className={cn(
                'flex items-center gap-[var(--space-3)] rounded-[var(--radius-card)] border bg-surface p-[var(--space-3)]',
                item.highlight ? 'border-primary/40' : 'border-outline-variant opacity-85'
              )}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-outline-variant bg-surface-container text-primary">
                <AppIcon name="leaf" size="sm" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate type-label text-on-surface">
                  {item.farm}
                </span>
                <span className="truncate type-caption text-on-surface-variant tabular-nums">
                  {item.meta}
                </span>
              </div>
              <Badge variant={item.highlight ? 'brand' : 'neutral'} size="sm" icon={null}>
                {item.status}
              </Badge>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};
