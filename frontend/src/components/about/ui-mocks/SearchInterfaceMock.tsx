import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

const SAMPLE_RESULTS = [1, 2, 3];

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
      className={cn(
        'w-full max-w-2xl min-w-0 overflow-hidden rounded-[var(--radius-panel)] border border-outline-variant bg-surface text-on-surface shadow-e1',
        className
      )}
    >
      {/* Search Input Area */}
      <div className="flex items-center gap-[var(--space-2)] min-[600px]:gap-[var(--space-3)] border-b border-outline-variant bg-surface-container p-[var(--space-3)] min-[600px]:p-[var(--space-4)]">
        <Icon name="search" size="sm" className="shrink-0 text-on-surface-variant" />
        <div className="min-w-0 flex-1">
          <p className="truncate [font:var(--type-body)] min-[600px]:[font:var(--type-body-large)] text-on-surface">
            Looking for 500kg organic tomatoes...
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-[var(--space-2)]">
          <div className="hidden min-[420px]:inline-flex h-[var(--size-chip-h)] items-center gap-[var(--space-1)] rounded-[var(--radius-chip)] border border-outline-variant bg-surface px-[var(--space-2)] [font:var(--type-caption)] font-medium text-on-surface-variant">
            <Icon name="tune" size="sm" />
            <span>Filters</span>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-primary">
            <Icon name="chevron_right" size="sm" />
          </div>
        </div>
      </div>

      {/* AI Processing / Results Area */}
      <div className="flex flex-col gap-[var(--space-4)] bg-background p-[var(--space-4)]">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.24, delay: 0.08, ease: [0.2, 0, 0, 1] }
          }
          className="flex items-start gap-[var(--space-3)] rounded-[var(--radius-card)] border border-primary/25 bg-primary-container/40 p-[var(--space-3)]"
        >
          <Icon name="auto_awesome" size="sm" className="mt-0.5 shrink-0 text-primary" />
          <div className="flex min-w-0 flex-col gap-[var(--space-1)]">
            <span className="[font:var(--type-label)] text-primary">
              AI Match Found
            </span>
            <span className="[font:var(--type-caption)] text-on-surface-variant">
              Found 3 farms matching &quot;organic tomatoes&quot; within 50 miles. High quality matches available.
            </span>
          </div>
        </motion.div>

        {/* Preview Result Rows */}
        <div className="flex flex-col gap-[var(--space-2)]">
          {SAMPLE_RESULTS.map((i) => (
            <motion.div
              key={i}
              initial={prefersReducedMotion ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.22, delay: 0.12 + i * 0.05, ease: [0.2, 0, 0, 1] }
              }
              className="flex items-center gap-[var(--space-3)] rounded-[var(--radius-card)] border border-outline-variant bg-surface p-[var(--space-3)]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-outline-variant bg-surface-container [font:var(--type-caption)] font-medium text-on-surface-variant">
                F{i}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-[var(--space-2)]">
                <div className="h-2 w-1/3 rounded-full bg-surface-variant" />
                <div className="h-2 w-1/4 rounded-full bg-surface-container" />
              </div>
              <div className="h-6 w-16 shrink-0 rounded-[var(--radius-chip)] border border-outline-variant bg-secondary-container" />
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};
