import React from 'react';
import { cn } from '@/lib/utils/cn';

export type SkeletonRounded =
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl'
  | '2xl'
  | 'full'
  | 'card'
  | 'button'
  | 'chip'
  | 'input'
  | 'media';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  rounded?: SkeletonRounded;
}

const roundedMap: Record<SkeletonRounded, string> = {
  xs: 'rounded-[var(--radius-xs)]',
  sm: 'rounded-[var(--radius-xs)]',
  md: 'rounded-[var(--radius-sm)]',
  lg: 'rounded-[var(--radius-card)]',
  xl: 'rounded-[var(--radius-card)]',
  '2xl': 'rounded-[var(--radius-lg)]',
  full: 'rounded-full',
  card: 'rounded-[var(--radius-card)]',
  button: 'rounded-[var(--radius-button)]',
  chip: 'rounded-[var(--radius-chip)]',
  input: 'rounded-[var(--radius-input)]',
  media: 'rounded-[var(--radius-media)]',
};

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  rounded = 'card',
  ...props
}) => (
  <div
    aria-hidden="true"
    className={cn(
      'skeleton-pulse motion-reduce:animate-none',
      roundedMap[rounded],
      className
    )}
    {...props}
  />
);

export const ProductCardSkeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading product"
    className={cn(
      'rounded-[var(--radius-card)] p-[var(--space-4)] bg-surface border border-outline-variant flex flex-col min-w-0',
      className
    )}
  >
    <Skeleton rounded="media" className="aspect-square w-full mb-[var(--space-4)]" />
    <div className="space-y-[var(--space-3)] flex-1 flex flex-col justify-between">
      <div className="space-y-[var(--space-2)]">
        <Skeleton rounded="sm" className="h-5 w-3/4" />
        <Skeleton rounded="sm" className="h-4 w-1/2" />
      </div>
      <div className="flex justify-between items-center pt-[var(--space-2)] gap-[var(--space-3)]">
        <Skeleton rounded="sm" className="h-6 w-20" />
        <Skeleton rounded="button" className="h-[var(--size-control-h)] w-24" />
      </div>
    </div>
  </div>
);

export const StatCardSkeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading statistic"
    className={cn(
      'rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-4)] min-w-0',
      className
    )}
  >
    <div className="flex items-center justify-between gap-[var(--space-3)]">
      <Skeleton rounded="sm" className="h-4 w-1/3" />
      <Skeleton rounded="chip" className="h-8 w-8 shrink-0" />
    </div>
    <Skeleton rounded="sm" className="h-8 w-1/2" />
    <Skeleton rounded="sm" className="h-3.5 w-2/3" />
  </div>
);

const CELL_WIDTHS = ['w-3/5', 'w-1/2', 'w-2/3', 'w-2/5'];

export const TableRowSkeleton: React.FC<{ columns?: number; rows?: number }> = ({
  columns = 5,
  rows = 4,
}) => (
  <>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <tr key={rIdx} className="border-b border-outline-variant last:border-b-0">
        {Array.from({ length: columns }).map((_, cIdx) => (
          <td key={cIdx} className="px-[var(--space-4)] py-[var(--space-4)]">
            <Skeleton
              rounded="sm"
              className={cn(
                'h-4',
                cIdx === 0
                  ? 'w-3/4'
                  : cIdx === columns - 1
                  ? 'w-16 ml-auto'
                  : CELL_WIDTHS[(rIdx + cIdx) % CELL_WIDTHS.length]
              )}
            />
          </td>
        ))}
      </tr>
    ))}
  </>
);

export const FeedCardSkeleton: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    aria-label="Loading post"
    className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-4)] space-y-[var(--space-4)] min-w-0"
  >
    <div className="flex items-center gap-[var(--space-3)]">
      <Skeleton rounded="full" className="h-[var(--size-avatar)] w-[var(--size-avatar)] shrink-0" />
      <div className="space-y-[var(--space-2)] flex-1 min-w-0">
        <Skeleton rounded="sm" className="h-4 w-1/3" />
        <Skeleton rounded="sm" className="h-3 w-1/5" />
      </div>
    </div>
    <div className="space-y-[var(--space-2)]">
      <Skeleton rounded="sm" className="h-4 w-full" />
      <Skeleton rounded="sm" className="h-4 w-4/5" />
    </div>
    <Skeleton rounded="media" className="aspect-[16/10] w-full" />
    <div className="flex items-center justify-between pt-[var(--space-2)] border-t border-outline-variant">
      <div className="flex gap-[var(--space-3)]">
        <Skeleton rounded="button" className="h-[var(--size-control-h)] w-20" />
        <Skeleton rounded="button" className="h-[var(--size-control-h)] w-20" />
      </div>
      <Skeleton rounded="full" className="h-[var(--size-control-h)] w-[var(--size-control-h)]" />
    </div>
  </div>
);
