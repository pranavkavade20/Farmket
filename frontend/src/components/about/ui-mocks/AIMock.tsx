import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR } from '@/lib/utils/format';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';

export const AIMock = ({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) => {
  const { t, locale } = useI18n();
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      style={style}
      aria-label={t('about.mockAiAria')}
      className={cn(
        'relative flex w-full max-w-80 min-w-0 flex-col overflow-hidden rounded-[var(--radius-panel)] border border-outline-variant bg-surface text-on-surface shadow-e1',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-[var(--space-2)] border-b border-outline-variant bg-surface-container p-[var(--space-4)]">
        <div className="flex min-w-0 items-center gap-[var(--space-3)]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <AppIcon name="sparkles" size="sm" />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate type-subtitle text-on-surface">
              {t('about.mockAiTitle')}
            </span>
            <span className="flex items-center gap-[var(--space-1)] type-caption text-on-surface-variant">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>{t('about.mockIllustrativePreview')}</span>
            </span>
          </div>
        </div>
        <span className="inline-flex h-6 items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface px-[var(--space-2)] type-label-small text-on-surface-variant shrink-0">
          {t('about.mockSample')}
        </span>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-[var(--space-4)] p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
        {/* Status Indicator Row */}
        <div className="flex items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container px-[var(--space-3)] py-[var(--space-2)]">
          <div className="flex min-w-0 items-center gap-[var(--space-2)] type-caption font-medium text-on-surface">
            <AppIcon
              name="package"
              size="sm"
              className="shrink-0 text-on-surface-variant"
            />
            <span className="truncate">{t('about.mockLotsCompared')}</span>
          </div>
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary">
            <AppIcon name="check" size="xs" />
          </span>
        </div>

        {/* Discovery Summary Card */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : {
                  duration: MOTION_DURATION.fast,
                  delay: 0.12,
                  ease: MOTION_EASE.standard,
                }
          }
          className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-card)] border border-primary/25 bg-primary-container/35 p-[var(--space-4)]"
        >
          <div className="flex items-center justify-between gap-[var(--space-2)]">
            <div className="flex items-center gap-[var(--space-2)]">
              <AppIcon name="leaf" size="sm" className="shrink-0 text-primary" />
              <span className="type-subtitle text-on-surface">
                {t('about.mockHarvestReadiness')}
              </span>
            </div>
            <AppIcon name="shield-check" size="sm" className="shrink-0 text-primary" />
          </div>

          <p className="type-caption leading-relaxed text-on-surface-variant">
            {t('about.mockAiDesc', { price: formatCurrencyINR(40, { locale }) })}
          </p>

          <div className="grid grid-cols-2 gap-[var(--space-2)] pt-[var(--space-1)]">
            <div className="rounded-[var(--radius-sm)] border border-outline-variant bg-surface px-[var(--space-2)] py-[var(--space-2)]">
              <p className="type-label-small text-on-surface-variant m-0">{t('about.mockStageLabel')}</p>
              <p className="type-label text-on-surface m-0">{t('about.mockStageHarvesting')}</p>
            </div>
            <div className="rounded-[var(--radius-sm)] border border-outline-variant bg-surface px-[var(--space-2)] py-[var(--space-2)]">
              <p className="type-label-small text-on-surface-variant m-0">{t('about.mockPreBookLabel')}</p>
              <p className="type-label text-primary m-0">{t('about.mockEligible')}</p>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
