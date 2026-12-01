import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType;
  cols?: 1 | 2 | 3 | 4 | 'auto-fit' | 'auto-fill';
  gap?: 'sm' | 'md' | 'lg';
}

export const Grid = React.forwardRef<HTMLDivElement, GridProps>(
  ({ className, as: Component = 'div', cols = 1, gap = 'md', ...props }, ref) => {
    const colClasses = {
      1: 'grid-cols-1',
      2: 'grid-cols-1 min-[600px]:grid-cols-2',
      3: 'grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3',
      4: 'grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4',
      'auto-fit': 'grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))]',
      'auto-fill': 'grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))]',
    };

    const gapClasses = {
      sm: 'gap-[var(--space-3)]',
      md: 'gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)]',
      lg: 'gap-[var(--space-6)] min-[840px]:gap-[var(--space-8)]',
    };

    return (
      <Component
        ref={ref}
        className={cn('grid min-w-0', colClasses[cols], gapClasses[gap], className)}
        {...props}
      />
    );
  }
);
Grid.displayName = 'Grid';
