import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Button, Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

export const AIMock = ({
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
      className={cn(
        'relative flex w-full max-w-80 min-w-0 flex-col overflow-hidden rounded-[var(--radius-panel)] border border-outline-variant bg-surface text-on-surface shadow-e1',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-[var(--space-3)] border-b border-outline-variant bg-surface-container p-[var(--space-4)]">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
          <Icon name="auto_awesome" size="sm" />
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="[font:var(--type-subtitle)] text-on-surface">
            Farmket AI
          </span>
          <span className="flex items-center gap-[var(--space-1)] [font:var(--type-caption)] text-on-surface-variant">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span>Active Analysis</span>
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-[var(--space-4)] p-[var(--space-4)] min-[600px]:p-[var(--space-5)]">
        {/* Status Indicator Row */}
        <div className="flex items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container px-[var(--space-3)] py-[var(--space-2)]">
          <div className="flex min-w-0 items-center gap-[var(--space-2)] [font:var(--type-caption)] font-medium text-on-surface">
            <Icon name="bar_chart" size="sm" className="shrink-0 text-on-surface-variant" />
            <span className="truncate">Analyzing market trends</span>
          </div>
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary">
            <Icon name="check" size="sm" />
          </span>
        </div>

        {/* Suggestion Card */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.24, delay: 0.12, ease: [0.2, 0, 0, 1] }
          }
          className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-card)] border border-primary/25 bg-primary-container/35 p-[var(--space-4)]"
        >
          <div className="flex items-center justify-between gap-[var(--space-2)]">
            <div className="flex items-center gap-[var(--space-2)]">
              <Icon name="trending_up" size="sm" className="shrink-0 text-primary" />
              <span className="[font:var(--type-subtitle)] text-on-surface">
                Price Optimization
              </span>
            </div>
            <Icon name="auto_awesome" size="sm" className="shrink-0 text-primary" />
          </div>

          <p className="[font:var(--type-caption)] leading-relaxed text-on-surface-variant">
            Based on current local demand and weather forecasts, increasing your price by{' '}
            <span className="font-semibold tabular-nums text-on-surface">8%</span> will maximize revenue without slowing sales velocity.
          </p>

          <div className="mt-[var(--space-1)] flex items-center gap-[var(--space-2)]">
            <Button
              type="button"
              variant="filled"
              size="sm"
              className="flex-1 whitespace-nowrap"
            >
              Apply Strategy
            </Button>
            <Button
              type="button"
              variant="outlined"
              size="sm"
              className="flex-1 whitespace-nowrap"
            >
              View Details
            </Button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
