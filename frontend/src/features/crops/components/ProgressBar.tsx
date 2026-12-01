import React, { useEffect } from 'react';
import { motion, useMotionValue, useTransform, animate, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';

interface ProgressBarProps {
  progress: number;
  className?: string;
  showLabel?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ progress, className, showLabel = false }) => {
  const safeProgress = Math.max(0, Math.min(100, progress));
  const prefersReducedMotion = useReducedMotion();
  const count = useMotionValue(prefersReducedMotion ? safeProgress : 0);
  const rounded = useTransform(count, Math.round);

  useEffect(() => {
    if (prefersReducedMotion) {
      count.set(safeProgress);
      return;
    }
    const controls = animate(count, safeProgress, { duration: 1, ease: 'easeOut' });
    return controls.stop;
  }, [safeProgress, count, prefersReducedMotion]);

  let colorClass = 'bg-primary';
  if (safeProgress >= 100) colorClass = 'bg-success';
  else if (safeProgress > 75) colorClass = 'bg-primary';
  else if (safeProgress > 40) colorClass = 'bg-warning';

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div
        className="w-full bg-surface-variant rounded-[var(--radius-full)] h-2 overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(safeProgress)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <motion.div
          className={cn('h-2 rounded-[var(--radius-full)]', colorClass)}
          initial={prefersReducedMotion ? false : { width: 0 }}
          animate={{ width: `${safeProgress}%` }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 1, ease: [0.16, 1, 0.3, 1] }
          }
        />
      </div>
      {showLabel && (
        <div className="flex justify-between items-center [font:var(--type-caption)] text-on-surface-variant font-medium tabular-nums">
          <span>Progress</span>
          <span>
            <motion.span>{rounded}</motion.span>%
          </span>
        </div>
      )}
    </div>
  );
};
