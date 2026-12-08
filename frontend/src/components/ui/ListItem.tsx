import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface ListProps extends React.HTMLAttributes<HTMLDivElement> {
  bordered?: boolean;
}

export const List = React.forwardRef<HTMLDivElement, ListProps>(
  ({ bordered = true, className, children, ...props }, ref) => (
    <div
      ref={ref}
      role="list"
      className={cn(
        'bg-surface overflow-hidden py-[var(--space-1)] flex flex-col gap-0.5',
        bordered && 'rounded-2xl border border-outline-variant',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
);
List.displayName = 'List';

export interface ListItemProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  leading?: React.ReactNode;
  overline?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  selected?: boolean;
  disabled?: boolean;
  divider?: boolean | 'full' | 'inset';
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
}

export const ListItem = React.forwardRef<HTMLElement, ListItemProps>(
  (
    {
      leading,
      overline,
      title,
      subtitle,
      trailing,
      selected = false,
      disabled = false,
      divider = false,
      onClick,
      className,
      ...props
    },
    ref
  ) => {
    const isInteractive = Boolean(onClick) && !disabled;
    const isTall = Boolean(subtitle || overline);
    const hasInsetDivider = divider === true || divider === 'inset';
    const hasFullDivider = divider === 'full';

    const rowInner = (
      <div
        className={cn(
          'flex items-center gap-[var(--space-3)] w-full px-[var(--space-3)] py-[var(--space-2)]',
          isTall ? 'min-h-[var(--size-list-row-tall)]' : 'min-h-[var(--size-list-row)]'
        )}
      >
        {leading && (
          <div
            className={cn(
              'shrink-0 flex items-center justify-center transition-standard',
              selected ? 'text-on-secondary-container' : 'text-on-surface-variant'
            )}
          >
            {leading}
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5 text-left">
          {overline && (
            <span
              className={cn(
                'type-caption font-medium leading-tight truncate',
                selected ? 'text-on-secondary-container opacity-80' : 'text-on-surface-variant'
              )}
            >
              {overline}
            </span>
          )}
          <span
            className={cn(
              'type-body-large leading-snug tracking-[-0.01em] truncate',
              selected ? 'text-on-secondary-container font-semibold' : 'text-on-surface font-medium'
            )}
          >
            {title}
          </span>
          {subtitle && (
            <span
              className={cn(
                'type-caption leading-snug truncate',
                selected ? 'text-on-secondary-container opacity-85' : 'text-on-surface-variant'
              )}
            >
              {subtitle}
            </span>
          )}
        </div>

        {trailing && (
          <div
            className={cn(
              'shrink-0 flex items-center gap-[var(--space-2)] type-caption',
              selected ? 'text-on-secondary-container' : 'text-on-surface-variant'
            )}
          >
            {trailing}
          </div>
        )}
      </div>
    );

    const dividerNode = (hasInsetDivider || hasFullDivider) && (
      <div
        aria-hidden="true"
        className={cn(
          'h-px bg-[color-mix(in_srgb,var(--color-on-surface)_8%,transparent)] mt-0.5',
          hasInsetDivider && 'mx-[var(--space-4)]'
        )}
      />
    );

    const rowSurfaceClasses = cn(
      'relative w-full rounded-xl text-left transition-all duration-150 ease-out',
      selected
        ? 'bg-secondary-container text-on-secondary-container'
        : 'bg-transparent text-on-surface',
      isInteractive &&
      (selected
        ? 'state focus-ring cursor-pointer active:scale-[0.99]'
        : 'hover:bg-surface-container state focus-ring cursor-pointer active:scale-[0.99]'),
      disabled && 'opacity-[var(--state-disabled)] pointer-events-none',
      className
    );

    if (onClick) {
      return (
        <div role="listitem" className="w-full px-[var(--space-2)]">
          <button
            ref={ref as React.Ref<HTMLButtonElement>}
            type="button"
            disabled={disabled}
            aria-current={selected ? 'true' : undefined}
            onClick={onClick}
            className={cn(rowSurfaceClasses, 'block touch-target')}
            {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
          >
            {rowInner}
          </button>
          {dividerNode}
        </div>
      );
    }

    return (
      <div role="listitem" className="w-full px-[var(--space-2)]">
        <div
          ref={ref as React.Ref<HTMLDivElement>}
          aria-current={selected ? 'true' : undefined}
          className={rowSurfaceClasses}
          {...(props as React.HTMLAttributes<HTMLDivElement>)}
        >
          {rowInner}
        </div>
        {dividerNode}
      </div>
    );
  }
);

ListItem.displayName = 'ListItem';