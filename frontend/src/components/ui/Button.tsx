import React from 'react';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/utils/cn';

/**
 * Canonical design-system button variants:
 * `primary`, `tonal`, `outline`, `ghost`, `danger`, `success`, `link`.
 * Legacy aliases (`filled`, `brand`, `secondary`, `outlined`, `text`, `neutral`) remain supported for backward compatibility.
 */
export type ButtonVariant =
  | 'primary'
  | 'tonal'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'success'
  | 'link'
  | /** @deprecated Use 'primary' */ 'filled'
  | /** @deprecated Use 'primary' */ 'brand'
  | /** @deprecated Use 'tonal' */ 'secondary'
  | /** @deprecated Use 'outline' */ 'outlined'
  | /** @deprecated Use 'ghost' or 'link' */ 'text'
  | /** @deprecated Use 'tonal' */ 'neutral';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'icon';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const ButtonSpinner = () => (
  <AppIcon name="loader" size="sm" className="text-current" />
);

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      children,
      disabled,
      style,
      ...props
    },
    ref
  ) => {
    const isTextButton = variant === 'ghost' || variant === 'text';
    const isLink = variant === 'link';

    const baseStyles =
      'relative inline-flex items-center justify-center rounded-xl type-label font-semibold tracking-[-0.01em] transition-all duration-150 ease-out enabled:active:scale-[0.98] select-none whitespace-nowrap cursor-pointer state focus-ring touch-target disabled:pointer-events-none';

    const filledDisabled =
      'disabled:bg-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] disabled:shadow-none';
    const textDisabled =
      'disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]';
    const outlineDisabled =
      'disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] disabled:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-on-surface)_12%,transparent)]';

    const variants: Record<ButtonVariant, string> = {
      primary: cn(
        'bg-primary text-on-primary enabled:hover:bg-primary-hover enabled:active:bg-primary-active before:hidden',
        filledDisabled
      ),
      filled: cn(
        'bg-primary text-on-primary enabled:hover:bg-primary-hover enabled:active:bg-primary-active before:hidden',
        filledDisabled
      ),
      brand: cn(
        'bg-primary text-on-primary enabled:hover:bg-primary-hover enabled:active:bg-primary-active before:hidden',
        filledDisabled
      ),
      success: cn(
        'bg-success text-on-success enabled:hover:bg-primary-hover enabled:active:bg-primary-active before:hidden',
        filledDisabled
      ),
      secondary: cn('bg-secondary-container text-on-secondary-container', filledDisabled),
      tonal: cn('bg-secondary-container text-on-secondary-container', filledDisabled),
      outline: cn(
        'bg-transparent text-on-surface shadow-[inset_0_0_0_1px_var(--color-outline-variant)] enabled:hover:bg-surface-container enabled:hover:shadow-[inset_0_0_0_1px_var(--color-outline)]',
        outlineDisabled
      ),
      outlined: cn(
        'bg-transparent text-on-surface shadow-[inset_0_0_0_1px_var(--color-outline-variant)] enabled:hover:bg-surface-container enabled:hover:shadow-[inset_0_0_0_1px_var(--color-outline)]',
        outlineDisabled
      ),
      ghost: cn(
        'bg-transparent text-on-surface-variant enabled:hover:bg-surface-container enabled:hover:text-on-surface',
        textDisabled
      ),
      text: cn(
        'bg-transparent text-primary enabled:hover:bg-surface-container',
        textDisabled
      ),
      danger: cn(
        'bg-error text-on-error enabled:hover:bg-error-hover enabled:active:bg-error before:hidden',
        filledDisabled
      ),
      neutral: cn('bg-inverse-surface text-inverse-on-surface', filledDisabled),
      link: cn(
        'bg-transparent text-link hover:underline underline-offset-4 p-0 min-h-0 h-auto min-w-0 rounded-md enabled:active:scale-100',
        textDisabled
      ),
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: cn(
        'min-h-[var(--size-control-sm-h)] gap-[var(--space-1-5)] type-label-medium',
        isTextButton ? 'px-[var(--space-3)]' : 'px-[var(--space-3)]'
      ),
      md: cn(
        'min-h-[var(--size-control-h)] gap-[var(--space-2)]',
        isTextButton ? 'px-[var(--space-3)]' : 'px-[var(--space-4)]'
      ),
      lg: cn(
        'min-h-[var(--size-search-h)] gap-[var(--space-2)]',
        isTextButton ? 'px-[var(--space-4)]' : 'px-[var(--space-5)]'
      ),
      xl: cn(
        'min-h-[var(--size-field-h)] gap-[var(--space-2)]',
        isTextButton ? 'px-[var(--space-5)]' : 'px-[var(--space-6)]'
      ),
      icon: 'h-[var(--size-control-h)] w-[var(--size-control-h)] min-w-[var(--size-control-h)] p-0 rounded-full',
    };

    return (
      <button
        ref={ref}
        style={style}
        className={cn(
          baseStyles,
          variants[variant],
          !isLink && sizes[size],
          fullWidth && 'w-full',
          className
        )}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        {...props}
      >
        <span
          className={cn(
            'inline-flex items-center justify-center gap-[var(--space-2)]',
            isLoading && 'opacity-0'
          )}
        >
          {leftIcon && (
            <span
              className="shrink-0 inline-flex items-center justify-center [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}
          {children}
          {rightIcon && (
            <span
              className="shrink-0 inline-flex items-center justify-center [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]"
              aria-hidden="true"
            >
              {rightIcon}
            </span>
          )}
        </span>
        {isLoading && (
          <span
            className="absolute inset-0 inline-flex items-center justify-center pointer-events-none"
            role="status"
          >
            <ButtonSpinner />
            <span className="sr-only">Loading...</span>
          </span>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button };