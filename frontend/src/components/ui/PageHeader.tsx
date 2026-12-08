import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils/cn';
import { AppIcon } from '@/components/icons';

export interface PageHeaderProps {
  title: string | React.ReactNode;
  description?: string | React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  backLink?: {
    to: string;
    label?: string;
  };
  breadcrumbs?: React.ReactNode;
  bordered?: boolean;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  badge,
  actions,
  backLink,
  breadcrumbs,
  bordered = false,
  className,
}) => {
  return (
    <header
      className={cn(
        'w-full min-w-0 flex flex-col gap-[var(--space-2)] pb-[var(--space-2)]',
        bordered && 'pb-[var(--space-4)] hairline-b',
        className
      )}
    >
      {breadcrumbs && <nav aria-label="Breadcrumb">{breadcrumbs}</nav>}

      {backLink && (
        <div>
          <Link
            to={backLink.to}
            className="state touch-target focus-ring inline-flex items-center gap-[var(--space-1)] type-label text-link rounded-[var(--radius-button)] py-[var(--space-1)] px-[var(--space-2)] -ml-2"
          >
            <AppIcon name="arrow-left" size="sm" />
            <span>{backLink.label || 'Back'}</span>
          </Link>
        </div>
      )}

      <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center min-[600px]:justify-between gap-[var(--space-4)] min-w-0">
        <div className="space-y-[var(--space-1)] min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-[var(--space-2)] min-w-0">
            <h1 className="type-headline text-on-surface m-0 break-words">
              {title}
            </h1>
            {badge && <div className="shrink-0">{badge}</div>}
          </div>
          {description && (
            <p className="type-body text-on-surface-variant max-w-[75ch] m-0">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-[var(--space-2)] min-[600px]:gap-[var(--space-3)] shrink-0">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
};

export default PageHeader;
