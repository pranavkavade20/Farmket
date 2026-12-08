import React, { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils/cn';
import { AppIcon } from '@/components/icons';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  checked?: boolean;
  indeterminate?: boolean;
  onChange?: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  (
    {
      checked = false,
      indeterminate = false,
      onChange,
      label,
      description,
      error,
      className,
      disabled = false,
      id,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const innerRef = useRef<HTMLInputElement | null>(null);
    const hasError = Boolean(error);
    const errorId = hasError ? `${inputId}-error` : undefined;
    const isActive = checked || indeterminate;

    useEffect(() => {
      if (innerRef.current) {
        innerRef.current.indeterminate = indeterminate;
      }
    }, [indeterminate]);

    const setRefs = (node: HTMLInputElement | null) => {
      innerRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(e.target.checked);
    };

    return (
      <div className={cn('flex flex-col gap-[var(--space-1)] text-left', className)}>
        <label
          htmlFor={inputId}
          className={cn(
            'group flex items-start gap-[var(--space-3)] select-none',
            disabled ? 'cursor-not-allowed' : 'cursor-pointer'
          )}
        >
          <span className="relative inline-grid place-items-center h-6 w-6 shrink-0 mt-0.5 rounded-full touch-target">
            <input
              ref={setRefs}
              id={inputId}
              type="checkbox"
              checked={checked}
              disabled={disabled}
              aria-invalid={hasError ? 'true' : undefined}
              aria-describedby={errorId}
              onChange={handleChange}
              className="sr-only peer"
              {...props}
            />
            {/* Soft circular hover / focus halo */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -inset-1.5 rounded-full opacity-0 transition-opacity duration-[var(--motion-fast)]',
                !disabled &&
                'group-hover:opacity-[var(--state-hover)] peer-focus-visible:opacity-[var(--state-focus)]',
                isActive ? 'bg-primary' : hasError ? 'bg-error' : 'bg-on-surface'
              )}
            />
            {/* Meta Web 20x20 softly rounded checkbox */}
            <span
              aria-hidden="true"
              className={cn(
                'relative h-5 w-5 rounded-md border-2 grid place-items-center transition-all duration-150 ease-out',
                !disabled && 'group-active:scale-90',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-primary peer-focus-visible:outline-offset-2',
                disabled
                  ? isActive
                    ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] border-transparent text-surface'
                    : 'bg-surface-container border-[color-mix(in_srgb,var(--color-on-surface)_24%,transparent)]'
                  : isActive
                    ? hasError
                      ? 'bg-error border-error text-on-error'
                      : 'bg-primary border-primary text-on-primary'
                    : hasError
                      ? 'bg-surface border-error'
                      : 'bg-surface border-outline group-hover:border-on-surface'
              )}
            >
              {indeterminate ? (
                <span className="w-2.5 h-0.5 rounded-full bg-current" />
              ) : checked ? (
                <AppIcon name="check" size="xs" strokeWidth={2.5} />
              ) : null}
            </span>
          </span>

          {(label || description) && (
            <div className="flex flex-col min-w-0 pt-0.5">
              {label && (
                <span
                  className={cn(
                    'type-label font-medium leading-snug tracking-[-0.005em]',
                    disabled
                      ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                      : 'text-on-surface'
                  )}
                >
                  {label}
                </span>
              )}
              {description && (
                <span
                  className={cn(
                    'type-caption leading-snug mt-0.5',
                    disabled
                      ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                      : 'text-on-surface-variant'
                  )}
                >
                  {description}
                </span>
              )}
            </div>
          )}
        </label>

        {hasError && (
          <p
            id={errorId}
            role="alert"
            className="flex items-center gap-[var(--space-1)] ml-9 type-caption font-medium text-error m-0"
          >
            <AppIcon name="alert-circle" size="sm" className="shrink-0" />
            <span>{error}</span>
          </p>
        )}
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';