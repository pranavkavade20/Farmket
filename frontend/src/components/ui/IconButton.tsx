import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/utils/cn';
import { AppIcon, type AppIconName, type AppIconSize } from '@/components/icons';

export type IconButtonVariant = 'standard' | 'filled' | 'tonal' | 'outlined';
export type IconButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'responsive';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  icon?: AppIconName;
  selected?: boolean;
  label?: string;
  badgeCount?: number;
  badgeDot?: boolean;
}

export interface IconLinkProps extends Omit<LinkProps, 'children'> {
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  icon?: AppIconName;
  selected?: boolean;
  label?: string;
  children?: React.ReactNode;
}

const ICON_SIZE_MAP: Record<IconButtonSize, AppIconSize> = {
  xs: 'xs',
  sm: 'sm',
  md: 'md',
  lg: 'lg',
  responsive: 'sm',
};

const sizeClasses: Record<IconButtonSize, string> = {
  xs: 'h-7 w-7 [&_svg]:w-[var(--size-icon-xs)] [&_svg]:h-[var(--size-icon-xs)]',
  sm: 'h-8 w-8 [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]',
  md: 'h-[var(--size-control-h)] w-[var(--size-control-h)] [&_svg]:w-[var(--size-icon-md)] [&_svg]:h-[var(--size-icon-md)]',
  lg: 'h-[var(--size-search-h)] w-[var(--size-search-h)] [&_svg]:w-[var(--size-icon-lg)] [&_svg]:h-[var(--size-icon-lg)]',
  responsive:
    'h-9 w-9 [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)] min-[840px]:h-8 min-[840px]:w-8 min-[840px]:[&_svg]:w-[var(--size-icon-xs)] min-[840px]:[&_svg]:h-[var(--size-icon-xs)] min-[1536px]:h-9 min-[1536px]:w-9 min-[1536px]:[&_svg]:w-[var(--size-icon-sm)] min-[1536px]:[&_svg]:h-[var(--size-icon-sm)]',
};

function buildIconButtonClasses(
  variant: IconButtonVariant,
  size: IconButtonSize,
  selected: boolean | undefined,
  className?: string
) {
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
        : 'bg-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface',
      clearDisabled
    ),
    filled: cn(
      isToggle && !isSelected
        ? 'bg-surface-container text-on-surface-variant hover:text-on-surface'
        : 'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-active before:hidden',
      filledDisabled
    ),
    tonal: cn(
      isToggle && !isSelected
        ? 'bg-surface-container text-on-surface-variant hover:text-on-surface'
        : 'bg-secondary-container text-on-secondary-container',
      filledDisabled
    ),
    outlined: cn(
      isSelected
        ? 'bg-inverse-surface text-inverse-on-surface shadow-none'
        : 'bg-transparent text-on-surface-variant shadow-[inset_0_0_0_1px_var(--color-outline-variant)] hover:bg-surface-container hover:shadow-[inset_0_0_0_1px_var(--color-outline)] hover:text-on-surface',
      'disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] disabled:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-on-surface)_12%,transparent)]'
    ),
  };

  return cn(
    'relative inline-grid place-items-center shrink-0 rounded-full transition-all duration-150 ease-out active:scale-95 select-none cursor-pointer state focus-ring touch-target disabled:pointer-events-none disabled:active:scale-100',
    sizeClasses[size],
    variants[variant],
    className
  );
}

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
    const isSelected = Boolean(selected);
    const isToggle = selected !== undefined;

    return (
      <button
        ref={ref}
        type={type}
        aria-label={resolvedLabel}
        aria-pressed={isToggle ? isSelected : undefined}
        disabled={disabled}
        className={buildIconButtonClasses(variant, size, selected, className)}
        {...props}
      >
        <span className="inline-flex items-center justify-center">
          {icon ? <AppIcon name={icon} size={ICON_SIZE_MAP[size]} active={isSelected} /> : children}
        </span>

        {badgeCount !== undefined && badgeCount > 0 ? (
          <span
            className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 shadow-[0_0_0_2px_var(--color-surface)] type-label-small font-bold tabular-nums text-on-error pointer-events-none"
          >
            {badgeCount > 99 ? '99+' : badgeCount}
          </span>
        ) : badgeDot ? (
          <span
            className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-error shadow-[0_0_0_2px_var(--color-surface)] pointer-events-none"
            aria-hidden="true"
          />
        ) : null}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';

const IconLink = React.forwardRef<HTMLAnchorElement, IconLinkProps>(
  (
    {
      className,
      variant = 'standard',
      size = 'md',
      icon,
      selected,
      label,
      children,
      'aria-label': ariaLabel,
      ...props
    },
    ref
  ) => {
    const resolvedLabel = ariaLabel ?? label;
    const isSelected = Boolean(selected);

    return (
      <Link
        ref={ref}
        aria-label={resolvedLabel}
        className={buildIconButtonClasses(variant, size, selected, className)}
        {...props}
      >
        <span className="inline-flex items-center justify-center">
          {icon ? <AppIcon name={icon} size={ICON_SIZE_MAP[size]} active={isSelected} /> : children}
        </span>
      </Link>
    );
  }
);

IconLink.displayName = 'IconLink';

export { IconButton, IconLink };