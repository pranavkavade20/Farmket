import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, type AppIconName } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR, formatNumber } from '@/lib/utils/format';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';

interface StatPreview {
  labelKey: string;
  value: string;
  icon: AppIconName;
  trend: string;
}

const NAV_ITEM_KEYS = [
  'about.mockDashNavOverview',
  'about.mockDashNavInventory',
  'about.mockDashNavOrders',
  'about.mockDashNavPrebookings',
];
const DEMAND_BARS = [30, 45, 25, 60, 75, 40, 90, 65, 80];

export const DashboardMock = ({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) => {
  const { t, locale } = useI18n();
  const prefersReducedMotion = useReducedMotion();

  const stats: StatPreview[] = [
    {
      labelKey: 'about.mockDashStatVolume',
      value: `${formatNumber(4200, 0)} ${t('units.kg')}`,
      icon: 'package',
      trend: '+12%',
    },
    {
      labelKey: 'about.mockDashStatSales',
      value: formatCurrencyINR(124500, { locale }),
      icon: 'trending-up',
      trend: '+8%',
    },
    {
      labelKey: 'about.mockDashStatBuyers',
      value: formatNumber(24, 0),
      icon: 'users',
      trend: '+3',
    },
  ];

  return (
    <div
      style={style}
      aria-label={t('about.mockDashAria')}
      className={cn(
        'flex w-full max-w-4xl min-w-0 overflow-hidden rounded-[var(--radius-panel)] border border-outline-variant bg-surface text-on-surface shadow-e1',
        className
      )}
    >
      {/* Sidebar */}
      <div className="hidden min-[840px]:flex w-40 shrink-0 flex-col gap-[var(--space-4)] border-r border-outline-variant bg-surface-container p-[var(--space-4)]">
        <div className="mb-[var(--space-2)] flex items-center gap-[var(--space-2)]">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-primary text-on-primary">
            <AppIcon name="leaf" size="sm" />
          </div>
          <span className="type-subtitle text-on-surface">Farmket</span>
        </div>
        <div className="flex flex-col gap-[var(--space-1)]">
          {NAV_ITEM_KEYS.map((key, i) => (
            <div
              key={key}
              className={`rounded-[var(--radius-chip)] px-[var(--space-3)] py-[var(--space-1)] type-caption font-medium ${
                i === 0
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant'
              }`}
            >
              {t(key)}
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col gap-[var(--space-4)] min-[600px]:gap-[var(--space-5)] bg-background p-[var(--space-4)] min-[600px]:p-[var(--space-6)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
          <div className="min-w-0">
            <h3 className="type-subtitle min-[600px]:type-title font-medium text-on-surface">
              {t('about.mockDashTitle')}
            </h3>
            <p className="type-caption text-on-surface-variant">
              {t('about.mockDashSub')}
            </p>
          </div>
          <span className="inline-flex h-[var(--size-chip-h)] items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface-container px-[var(--space-3)] type-label-small text-on-surface-variant shrink-0">
            {t('about.mockIllustrativePreview')}
          </span>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 gap-[var(--space-3)] min-[600px]:grid-cols-3 min-[600px]:gap-[var(--space-4)] min-w-0">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.labelKey}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      duration: MOTION_DURATION.fast,
                      delay: i * 0.06,
                      ease: MOTION_EASE.standard,
                    }
              }
              className="flex min-w-0 flex-col gap-[var(--space-2)] rounded-[var(--radius-card)] border border-outline-variant bg-surface p-[var(--space-3)] min-[600px]:p-[var(--space-4)]"
            >
              <div className="flex items-center gap-[var(--space-1)] type-caption font-medium text-on-surface-variant">
                <AppIcon name={stat.icon} size="sm" className="shrink-0" />
                <span className="truncate">{t(stat.labelKey)}</span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-[var(--space-2)] gap-y-[var(--space-1)]">
                <span className="type-subtitle min-[600px]:type-title font-medium tabular-nums whitespace-nowrap text-on-surface">
                  {stat.value}
                </span>
                <span className="type-caption font-medium tabular-nums whitespace-nowrap text-primary">
                  {stat.trend}
                </span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Chart Area */}
        <div className="flex min-h-[160px] flex-1 flex-col gap-[var(--space-4)] rounded-[var(--radius-card)] border border-outline-variant bg-surface p-[var(--space-4)]">
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
            <div className="flex items-center gap-[var(--space-2)] type-caption font-medium text-on-surface-variant">
              <AppIcon name="chart-bar" size="sm" className="shrink-0" />
              <span>{t('about.mockDashChartTitle')}</span>
            </div>
            <span className="type-caption font-medium text-primary">
              {t('about.mockDashPeakWindow')}
            </span>
          </div>
          <div
            aria-hidden="true"
            className="flex h-28 w-full items-end gap-[var(--space-2)] px-[var(--space-1)]"
          >
            {DEMAND_BARS.map((h, i) => (
              <motion.div
                key={i}
                style={{ height: `${h}%` }}
                initial={prefersReducedMotion ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : {
                        duration: MOTION_DURATION.base,
                        delay: 0.12 + i * 0.03,
                        ease: MOTION_EASE.standard,
                      }
                }
                className={`origin-bottom flex-1 rounded-t-[var(--radius-xs)] ${
                  i === 6 ? 'bg-primary' : 'bg-primary-container'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
