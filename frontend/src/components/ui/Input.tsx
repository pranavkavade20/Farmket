import React, { useId, useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { AppIcon } from '@/components/icons';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  isSuccess?: boolean;
  icon?: React.ReactNode;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  inputSize?: 'sm' | 'md' | 'lg';
  showPasswordToggle?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      isSuccess,
      icon,
      leftElement,
      rightElement,
      inputSize = 'md',
      showPasswordToggle = true,
      className,
      type = 'text',
      id,
      disabled,
      style,
      ...props
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false);
    const generatedId = useId();
    const isPasswordType = type === 'password';
    const computedType = isPasswordType && showPassword ? 'text' : type;
    const inputId = id ?? generatedId;
    const hasError = Boolean(error);
    const errorId = hasError ? `${inputId}-error` : undefined;
    const helperId = !hasError && helperText ? `${inputId}-helper` : undefined;
    const describedBy = errorId ?? helperId;
    const isCompact = inputSize === 'sm';

    const sizeClasses: Record<NonNullable<InputProps['inputSize']>, string> = {
      sm: 'h-[var(--size-control-h)] px-[var(--space-3)] type-body',
      md: 'h-[var(--size-field-h)] px-[var(--space-4)] type-body-large',
      lg: 'h-[calc(var(--size-field-h)+var(--space-2))] px-[var(--space-4)] type-body-large',
    };

    const effectiveLeftElement = leftElement ?? icon;
    const showStatusTrailing = !isPasswordType && !rightElement && (hasError || isSuccess);
    const hasTrailing = (isPasswordType && showPasswordToggle) || Boolean(rightElement) || showStatusTrailing;

    return (
      <div className="group w-full flex flex-col gap-[var(--space-1)] text-left">
        {label && (
          <label
            htmlFor={inputId}
            className={cn(
              'type-label-medium font-semibold tracking-[-0.005em] select-none transition-standard px-0.5',
              disabled
                ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                : hasError
                  ? 'text-error'
                  : isSuccess
                    ? 'text-success'
                    : 'text-on-surface-variant group-focus-within:text-on-surface'
            )}
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {effectiveLeftElement && (
            <div
              className={cn(
                'pointer-events-none absolute flex items-center justify-center transition-standard [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]',
                isCompact ? 'left-[var(--space-3)]' : 'left-[var(--space-4)]',
                disabled
                  ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                  : hasError
                    ? 'text-error'
                    : 'text-on-surface-variant group-focus-within:text-primary'
              )}
              aria-hidden="true"
            >
              {effectiveLeftElement}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            type={computedType}
            aria-invalid={hasError ? 'true' : undefined}
            aria-describedby={describedBy}
            disabled={disabled}
            style={style}
            className={cn(
              'block w-full rounded-[var(--radius-input)] border bg-surface-container text-on-surface placeholder:text-on-surface-variant',
              'transition-all duration-150 ease-out focus:bg-surface focus:outline-none focus-visible:outline-none focus:ring-1',
              'disabled:cursor-not-allowed disabled:bg-surface-container disabled:border-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] disabled:placeholder:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]',
              sizeClasses[inputSize],
              hasError
                ? 'bg-surface border-error focus:border-error focus:ring-error'
                : isSuccess
                  ? 'border-success focus:border-success focus:ring-success'
                  : 'border-outline-variant hover:border-outline focus:border-primary focus:ring-primary',
              effectiveLeftElement && (isCompact ? 'pl-10' : 'pl-11'),
              hasTrailing && (isCompact ? 'pr-11' : 'pr-12'),
              className
            )}
            {...props}
          />

          {isPasswordType && showPasswordToggle && (
            <div className={cn('absolute flex items-center justify-center', isCompact ? 'right-1' : 'right-1.5')}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => setShowPassword((prev) => !prev)}
                className={cn(
                  'relative rounded-full inline-grid place-items-center text-on-surface-variant hover:text-on-surface hover:bg-[color-mix(in_srgb,var(--color-on-surface)_8%,transparent)] active:scale-95 transition-standard state focus-ring touch-target cursor-pointer disabled:pointer-events-none disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]',
                  isCompact ? 'h-8 w-8' : 'h-9 w-9'
                )}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <AppIcon name={showPassword ? 'eye-off' : 'eye'} size="sm" />
              </button>
            </div>
          )}

          {rightElement && !isPasswordType && (
            <div className={cn('absolute flex items-center justify-center', isCompact ? 'right-2' : 'right-3')}>
              {rightElement}
            </div>
          )}

          {showStatusTrailing && hasError && (
            <div
              className={cn(
                'pointer-events-none absolute flex items-center justify-center text-error',
                isCompact ? 'right-[var(--space-3)]' : 'right-[var(--space-4)]'
              )}
              aria-hidden="true"
            >
              <AppIcon name="alert-circle" size="sm" />
            </div>
          )}

          {showStatusTrailing && isSuccess && !hasError && (
            <div
              className={cn(
                'pointer-events-none absolute flex items-center justify-center text-success',
                isCompact ? 'right-[var(--space-3)]' : 'right-[var(--space-4)]'
              )}
              aria-hidden="true"
            >
              <AppIcon name="check-circle" size="sm" />
            </div>
          )}
        </div>

        {hasError && (
          <p
            id={errorId}
            role="alert"
            className="flex items-center gap-[var(--space-1)] type-caption font-medium text-error px-0.5 m-0"
          >
            <AppIcon name="alert-circle" size="sm" className="shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {!hasError && helperText && (
          <p
            id={helperId}
            className="type-caption text-on-surface-variant px-0.5 m-0"
          >
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
export { Input };