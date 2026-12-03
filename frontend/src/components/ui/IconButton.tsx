import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon, type IconName } from './Icon';

export type IconButtonVariant = 'standard' | 'filled' | 'tonal' | 'outlined';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  selected?: boolean;
  label?: string;
  badgeCount?: number;
  badgeDot?: boolean;
}

const sizeClasses: Record<NonNullable<IconButtonProps['size']>, string> = {
  sm: 'h-8 w-8 [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]',
  md: 'h-[var(--size-control-h)] w-[var(--size-control-h)] [&_svg]:w-[var(--size-icon)] [&_svg]:h-[var(--size-icon)]',
  lg: 'h-[var(--size-search-h)] w-[var(--size-search-h)] [&_svg]:w-[var(--size-icon)] [&_svg]:h-[var(--size-icon)]',
};

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      className,
      variant = 'standard',
      size = 'md',
      icon,
      selected,
      label,
      badgeCount,
      badgeDot = false,
      children,
      disabled,
      type = 'button',
      'aria-label': ariaLabel,
      ...props
    },
    ref
  ) => {
    const resolvedLabel = ariaLabel ?? label;
    const isToggle = selected !== undefined;
    const isSelected = Boolean(selected);

    const filledDisabled =
      'disabled:bg-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]';
    const clearDisabled =
      'disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]';

    const variants: Record<IconButtonVariant, string> = {
      standard: cn(
        isSelected
          ? 'bg-secondary-container text-on-secondary-container'
          : 'bg-transparent text-on-surface-variant hover:text-on-surface',
        clearDisabled
      ),
      filled: cn(
        isToggle && !isSelected
          ? 'bg-surface-variant text-on-surface-variant hover:text-on-surface'
          : 'bg-primary text-on-primary',
        filledDisabled
      ),
      tonal: cn(
        isToggle && !isSelected
          ? 'bg-surface-variant text-on-surface-variant hover:text-on-surface'
          : 'bg-secondary-container text-on-secondary-container',
        filledDisabled
      ),
      outlined: cn(
        isSelected
          ? 'bg-inverse-surface text-inverse-on-surface shadow-none'
          : 'bg-transparent text-on-surface-variant shadow-[inset_0_0_0_1px_var(--color-outline)] hover:text-on-surface',
        'disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] disabled:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-on-surface)_12%,transparent)]'
      ),
    };

    return (
      <button
        ref={ref}
        type={type}
        aria-label={resolvedLabel}
        aria-pressed={isToggle ? isSelected : undefined}
        disabled={disabled}
        className={cn(
          'relative inline-grid place-items-center shrink-0 rounded-full transition-standard select-none cursor-pointer state focus-ring touch-target disabled:pointer-events-none',
          sizeClasses[size],
          variants[variant],
          className
        )}
        {...props}
      >
        <span className="inline-flex items-center justify-center">
          {icon ? <Icon name={icon} filled={isSelected} /> : children}
        </span>

        {badgeCount !== undefined && badgeCount > 0 ? (
          <span
            className="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 type-label-small font-bold tabular-nums text-on-error pointer-events-none"
          >
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        ) : badgeDot ? (
          <span
            className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-error pointer-events-none"
            aria-hidden="true"
          />
        ) : null}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';

export { IconButton };
