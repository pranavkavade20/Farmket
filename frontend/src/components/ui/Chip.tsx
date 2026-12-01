import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon, type IconName } from './Icon';

export type ChipVariant = 'filter' | 'assist' | 'input' | 'suggestion';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ChipVariant;
  selected?: boolean;
  leadingIcon?: IconName | React.ReactNode;
  showCheck?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
}

const renderLeading = (
  selected: boolean,
  showCheck: boolean,
  leadingIcon?: IconName | React.ReactNode
) => {
  if (selected && showCheck) {
    return <Icon name="check" size="sm" className="shrink-0" />;
  }
  if (!leadingIcon) return null;
  if (typeof leadingIcon === 'string') {
    return <Icon name={leadingIcon as IconName} size="sm" className="shrink-0" />;
  }
  return (
    <span
      className="shrink-0 inline-flex items-center justify-center [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]"
      aria-hidden="true"
    >
      {leadingIcon}
    </span>
  );
};

const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  (
    {
      className,
      variant = 'filter',
      selected = false,
      leadingIcon,
      showCheck = true,
      onDismiss,
      dismissLabel = 'Remove',
      children,
      disabled = false,
      type = 'button',
      style,
      onClick,
      ...props
    },
    ref
  ) => {
    const surfaceClasses = cn(
      selected
        ? 'bg-secondary-container text-on-secondary-container shadow-none'
        : 'bg-transparent text-on-surface-variant shadow-[inset_0_0_0_1px_var(--color-outline)] hover:text-on-surface',
      disabled &&
        (selected
          ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] pointer-events-none'
          : 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] pointer-events-none')
    );

    const iconNode = renderLeading(selected, showCheck && variant !== 'assist', leadingIcon);

    if (onDismiss) {
      return (
        <div
          style={{ font: 'var(--type-label)', ...style }}
          className={cn(
            'inline-flex items-center h-[var(--size-chip-h)] rounded-[var(--radius-chip)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] select-none whitespace-nowrap flex-none',
            iconNode ? 'pl-[var(--space-2)]' : 'pl-[var(--space-3)]',
            'pr-[var(--space-1)] gap-[var(--space-1)]',
            surfaceClasses,
            className
          )}
        >
          {onClick ? (
            <button
              ref={ref}
              type={type}
              disabled={disabled}
              aria-pressed={variant === 'filter' ? selected : undefined}
              onClick={onClick}
              className="inline-flex items-center gap-[var(--space-2)] h-full rounded-[var(--radius-chip)] state focus-ring touch-target cursor-pointer"
              {...props}
            >
              {iconNode}
              <span>{children}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-[var(--space-2)]">
              {iconNode}
              <span>{children}</span>
            </span>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={onDismiss}
            aria-label={
              typeof children === 'string'
                ? `${dismissLabel} ${children}`
                : dismissLabel
            }
            className="h-6 w-6 rounded-full inline-grid place-items-center text-current state focus-ring touch-target cursor-pointer"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        aria-pressed={variant === 'filter' ? selected : undefined}
        onClick={onClick}
        style={{ font: 'var(--type-label)', ...style }}
        className={cn(
          'inline-flex items-center justify-center h-[var(--size-chip-h)] rounded-[var(--radius-chip)] gap-[var(--space-2)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] select-none whitespace-nowrap flex-none state focus-ring touch-target cursor-pointer',
          iconNode ? 'pl-[var(--space-2)] pr-[var(--space-3)]' : 'px-[var(--space-3)]',
          surfaceClasses,
          className
        )}
        {...props}
      >
        {iconNode}
        <span>{children}</span>
      </button>
    );
  }
);

Chip.displayName = 'Chip';

export interface ChipGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  wrap?: boolean;
}

const ChipGroup: React.FC<ChipGroupProps> = ({
  wrap = false,
  className,
  children,
  ...props
}) => (
  <div
    role="group"
    className={cn(
      'flex items-center gap-[var(--space-2)]',
      wrap ? 'flex-wrap' : 'overflow-x-auto pb-[var(--space-1)]',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export { Chip, ChipGroup };
