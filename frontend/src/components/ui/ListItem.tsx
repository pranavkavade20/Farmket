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
        'bg-surface overflow-hidden',
        bordered && 'rounded-[var(--radius-card)] border border-outline-variant',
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

    const content = (
      <>
        <div
          className={cn(
            'flex items-center gap-[var(--space-4)] w-full px-[var(--space-4)] py-[var(--space-2)]',
            isTall ? 'min-h-[var(--size-list-row-tall)]' : 'min-h-[var(--size-list-row)]'
          )}
        >
          {leading && (
            <div
              className={cn(
                'shrink-0 flex items-center justify-center',
                selected ? 'text-on-secondary-container' : 'text-on-surface-variant'
              )}
            >
              {leading}
            </div>
          )}

          <div className="flex-1 min-w-0 flex flex-col justify-center text-left">
            {overline && (
              <span
                style={{ font: 'var(--type-caption)' }}
                className={cn(
                  'truncate',
                  selected ? 'text-on-secondary-container' : 'text-on-surface-variant'
                )}
              >
                {overline}
              </span>
            )}
            <span
              style={{ font: 'var(--type-body-large)' }}
              className={cn(
                'truncate',
                selected ? 'text-on-secondary-container font-medium' : 'text-on-surface'
              )}
            >
              {title}
            </span>
            {subtitle && (
              <span
                style={{ font: 'var(--type-caption)' }}
                className={cn(
                  'truncate',
                  selected ? 'text-on-secondary-container' : 'text-on-surface-variant'
                )}
              >
                {subtitle}
              </span>
            )}
          </div>

          {trailing && (
            <div
              style={{ font: 'var(--type-caption)' }}
              className={cn(
                'shrink-0 flex items-center gap-[var(--space-2)]',
                selected ? 'text-on-secondary-container' : 'text-on-surface-variant'
              )}
            >
              {trailing}
            </div>
          )}
        </div>

        {(hasInsetDivider || hasFullDivider) && (
          <div
            aria-hidden="true"
            className={cn(
              'h-px bg-outline-variant',
              hasInsetDivider && leading && 'ml-[calc(var(--space-4)+var(--size-avatar)+var(--space-4))]',
              hasInsetDivider && !leading && 'ml-[var(--space-4)]'
            )}
          />
        )}
      </>
    );

    const containerClasses = cn(
      'relative w-full text-left transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)]',
      selected
        ? 'bg-secondary-container text-on-secondary-container'
        : 'bg-surface text-on-surface',
      isInteractive && 'state focus-ring cursor-pointer',
      disabled && 'opacity-[var(--state-disabled)] pointer-events-none',
      className
    );

    if (onClick) {
      return (
        <button
          ref={ref as React.Ref<HTMLButtonElement>}
          type="button"
          role="listitem"
          disabled={disabled}
          aria-current={selected ? 'true' : undefined}
          onClick={onClick}
          className={cn(containerClasses, 'block touch-target')}
          {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        >
          {content}
        </button>
      );
    }

    return (
      <div
        ref={ref as React.Ref<HTMLDivElement>}
        role="listitem"
        aria-current={selected ? 'true' : undefined}
        className={containerClasses}
        {...(props as React.HTMLAttributes<HTMLDivElement>)}
      >
        {content}
      </div>
    );
  }
);

ListItem.displayName = 'ListItem';
