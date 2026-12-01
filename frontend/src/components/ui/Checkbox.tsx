import React, { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon } from './Icon';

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
            {/* Hover / Focus state halo */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -inset-2 rounded-full opacity-0 transition-opacity duration-[var(--motion-fast)]',
                !disabled && 'group-hover:opacity-[var(--state-hover)] peer-focus-visible:opacity-[var(--state-focus)]',
                isActive ? 'bg-primary' : hasError ? 'bg-error' : 'bg-on-surface'
              )}
            />
            {/* Material 3 18x18 Box (2px computed radius) */}
            <span
              aria-hidden="true"
              className={cn(
                'relative h-[18px] w-[18px] rounded-[calc(var(--radius-xs)/2)] border-2 grid place-items-center transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)]',
                'peer-focus-visible:outline-[var(--focus-ring)] peer-focus-visible:outline-offset-[var(--focus-offset)]',
                disabled
                  ? isActive
                    ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] border-transparent text-surface'
                    : 'bg-transparent border-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                  : isActive
                  ? hasError
                    ? 'bg-error border-error text-on-error'
                    : 'bg-primary border-primary text-on-primary'
                  : hasError
                  ? 'bg-transparent border-error'
                  : 'bg-transparent border-outline group-hover:border-on-surface'
              )}
            >
              {indeterminate ? (
                <span className="w-2.5 h-0.5 rounded-full bg-current" />
              ) : checked ? (
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
                  <path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                </svg>
              ) : null}
            </span>
          </span>

          {(label || description) && (
            <div className="flex flex-col min-w-0 pt-0.5">
              {label && (
                <span
                  style={{ font: 'var(--type-label)' }}
                  className={cn(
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
                  style={{ font: 'var(--type-caption)' }}
                  className={cn(
                    'mt-0.5',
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
            style={{ font: 'var(--type-caption)' }}
            className="flex items-center gap-[var(--space-1)] ml-9 text-error"
          >
            <Icon name="error" size="sm" className="shrink-0" />
            <span>{error}</span>
          </p>
        )}
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';
