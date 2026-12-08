import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Badge } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR, formatNumber } from '@/lib/utils/format';
import { MOTION_DURATION, MOTION_EASE } from '@/styles/motion';

const SAMPLE_LISTINGS = [
  {
    farm: 'Green Valley Farms',
    meta: `${formatCurrencyINR(40)} / kg · ${formatNumber(500, 0)} kg ready`,
    status: 'Harvesting',
    highlight: true,
  },
  {
    farm: 'Sahyadri Growers',
    meta: `${formatCurrencyINR(38)} / kg · Organic produce`,
    status: 'Available',
    highlight: false,
  },
];

export const SearchInterfaceMock = ({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      style={style}
      aria-label="Illustrative preview of marketplace search and filters"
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
            organic tomatoes
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-[var(--space-2)]">
          <div className="hidden min-[600px]:inline-flex h-[var(--size-chip-h)] items-center gap-[var(--space-1)] rounded-[var(--radius-chip)] border border-outline-variant bg-surface px-[var(--space-2)] type-caption font-medium text-on-surface-variant">
            <AppIcon name="sliders" size="xs" />
            <span>Organic</span>
          </div>
          <span className="inline-flex h-[var(--size-chip-h)] items-center rounded-[var(--radius-chip)] border border-outline-variant bg-surface px-[var(--space-2)] type-label-small text-on-surface-variant">
            Preview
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
              Direct Catalog Matches
            </span>
            <span className="type-caption text-on-surface-variant">
              Filtered active listings matching &quot;organic tomatoes&quot; with verified unit pricing and stock.
            </span>
          </div>
        </motion.div>

        {/* Preview Result Rows */}
        <div className="flex flex-col gap-[var(--space-2)]">
          {SAMPLE_LISTINGS.map((item, i) => (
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
