import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon, type IconName } from './Icon';

export type IconButtonVariant = 'standard' | 'filled' | 'tonal' | 'outlined';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant;
  icon?: IconName;
  selected?: boolean;
  label?: string;
  badgeCount?: number;
  badgeDot?: boolean;
}

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      className,
      variant = 'standard',
      icon,
      selected = false,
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

    const filledDisabled =
      'disabled:bg-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]';
    const clearDisabled =
      'disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]';

    const variants: Record<IconButtonVariant, string> = {
      standard: cn(
        selected
          ? 'bg-secondary-container text-on-secondary-container'
          : 'bg-transparent text-on-surface-variant hover:text-on-surface',
        clearDisabled
      ),
      filled: cn(
        selected
          ? 'bg-primary text-on-primary'
          : 'bg-primary text-on-primary',
        filledDisabled
      ),
      tonal: cn(
        selected
          ? 'bg-secondary-container text-on-secondary-container'
          : 'bg-secondary-container text-on-secondary-container',
        filledDisabled
      ),
      outlined: cn(
        selected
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
        aria-pressed={selected || undefined}
        disabled={disabled}
        className={cn(
          'relative inline-grid place-items-center shrink-0 h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] select-none cursor-pointer state focus-ring touch-target disabled:pointer-events-none',
          variants[variant],
          className
        )}
        {...props}
      >
        <span className="inline-flex items-center justify-center [&_svg]:w-[var(--size-icon)] [&_svg]:h-[var(--size-icon)]">
          {icon ? <Icon name={icon} filled={selected} /> : children}
        </span>

        {badgeCount !== undefined && badgeCount > 0 ? (
          <span
            style={{ font: 'var(--type-caption)', fontWeight: 700 }}
            className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-on-error pointer-events-none"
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
