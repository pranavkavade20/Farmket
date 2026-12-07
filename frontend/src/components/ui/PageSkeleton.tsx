import React, { useEffect, useState } from 'react';
import { Skeleton } from './Skeleton';
import { cn } from '@/lib/utils/cn';

export interface PageSkeletonProps {
  className?: string;
  /** Delay before showing the skeleton to avoid flash on fast loads (default 150ms per contract). */
  delayMs?: number;
  variant?: 'grid' | 'list';
  /** Include outer viewport padding (disable inside DashboardLayout/WorkspacePage to avoid double padding). */
  padded?: boolean;
}

export const PageSkeleton: React.FC<PageSkeletonProps> = ({
  className,
  delayMs = 150,
  variant = 'grid',
  padded = true,
}) => {
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) return;
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  const shellClasses = padded
    ? 'w-full min-w-0 max-w-[var(--size-content-max)] mx-auto p-[var(--space-4)] min-[600px]:p-[var(--space-6)]'
    : 'w-full min-w-0';

  if (!visible) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading page"
        className={cn(shellClasses, 'min-h-40', className)}
      />
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading page"
      className={cn(shellClasses, 'space-y-[var(--space-6)]', className)}
    >
      <div className="space-y-[var(--space-2)] min-w-0">
        <Skeleton rounded="sm" className="h-8 w-full max-w-56" />
        <Skeleton rounded="sm" className="h-4 w-full max-w-80" />
      </div>

      {variant === 'list' ? (
        <div className="rounded-[var(--radius-card)] bg-surface border border-outline-variant divide-y divide-outline-variant">
          {['w-2/5', 'w-1/2', 'w-1/3', 'w-3/5', 'w-2/5'].map((titleWidth, i) => (
            <div
              key={i}
              className="flex items-center gap-[var(--space-4)] p-[var(--space-4)] min-h-[var(--size-list-row-tall)]"
            >
              <Skeleton
                rounded="full"
                className="w-[var(--size-avatar)] h-[var(--size-avatar)] shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-[var(--space-2)]">
                <Skeleton rounded="sm" className={cn('h-4 max-w-full', titleWidth)} />
                <Skeleton rounded="sm" className="h-3.5 w-3/5 max-w-full" />
              </div>
              <Skeleton rounded="chip" className="h-[var(--size-chip-h)] w-20 shrink-0" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-[var(--space-4)] grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)] space-y-[var(--space-3)] min-w-0"
            >
              <Skeleton rounded="media" className="aspect-[16/10] w-full" />
              <Skeleton rounded="sm" className="h-5 w-3/4" />
              <Skeleton rounded="sm" className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
