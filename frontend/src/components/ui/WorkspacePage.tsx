import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface WorkspacePageProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: React.ElementType;
  /** Width constraint inside the DashboardLayout shell. Defaults to 'default' (--size-content-max). */
  maxWidth?: 'default' | 'narrow' | 'full';
  /** Vertical rhythm between major page sections. Defaults to 'md' (24px mobile, 32px >=600px). */
  gap?: 'sm' | 'md' | 'lg';
}

const maxWidthClasses: Record<NonNullable<WorkspacePageProps['maxWidth']>, string> = {
  default: 'max-w-[var(--size-content-max)]',
  narrow: 'max-w-[var(--size-feed-max)]',
  full: 'max-w-none',
};

const gapClasses: Record<NonNullable<WorkspacePageProps['gap']>, string> = {
  sm: 'gap-[var(--space-4)] min-[600px]:gap-[var(--space-6)]',
  md: 'gap-[var(--space-6)] min-[600px]:gap-[var(--space-8)]',
  lg: 'gap-[var(--space-8)] min-[600px]:gap-[var(--space-10)]',
};

/**
 * Canonical page container for routes rendered inside DashboardLayout.
 * Relies on DashboardLayout for outer viewport padding/margins so sidebar pages
 * align consistently without double-padding or mismatched container widths.
 */
export const WorkspacePage = React.forwardRef<HTMLDivElement, WorkspacePageProps>(
  ({ className, as: Component = 'div', maxWidth = 'default', gap = 'md', ...props }, ref) => {
    return (
      <Component
        ref={ref}
        className={cn(
          'w-full min-w-0 mx-auto flex flex-col',
          maxWidthClasses[maxWidth],
          gapClasses[gap],
          className
        )}
        {...props}
      />
    );
  }
);

WorkspacePage.displayName = 'WorkspacePage';

export interface WorkspaceStateProps extends React.HTMLAttributes<HTMLDivElement> {
  maxWidth?: 'sm' | 'md' | 'lg';
}

const stateWidthClasses: Record<NonNullable<WorkspaceStateProps['maxWidth']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-2xl',
  lg: 'max-w-3xl',
};

/**
 * Centered container for loading, error, empty, or access-restricted states inside WorkspacePage.
 */
export const WorkspaceState: React.FC<WorkspaceStateProps> = ({
  className,
  maxWidth = 'md',
  children,
  ...props
}) => {
  return (
    <div
      className={cn(
        'w-full min-w-0 mx-auto py-[var(--space-8)] min-[600px]:py-[var(--space-12)]',
        stateWidthClasses[maxWidth],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export default WorkspacePage;
