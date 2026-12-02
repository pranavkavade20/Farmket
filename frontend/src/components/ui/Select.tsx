import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon } from './Icon';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  isSuccess?: boolean;
  options: { label: string; value: string | number }[];
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, helperText, isSuccess, options, id, disabled, style, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const hasError = Boolean(error);
    const errorId = hasError ? `${selectId}-error` : undefined;
    const helperId = !hasError && helperText ? `${selectId}-helper` : undefined;

    return (
      <div className="group w-full flex flex-col gap-[var(--space-1)] text-left">
        {label && (
          <label
            htmlFor={selectId}
            className={cn(
              'type-label-medium select-none transition-standard',
              disabled
                ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                : hasError
                ? 'text-error'
                : isSuccess
                ? 'text-success'
                : 'text-on-surface-variant group-focus-within:text-primary'
            )}
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            aria-invalid={hasError ? 'true' : undefined}
            aria-describedby={errorId ?? helperId}
            style={style}
            className={cn(
              'block w-full appearance-none h-[var(--size-field-h)] rounded-[var(--radius-input)] border bg-surface px-[var(--space-4)] pr-12 type-body-large text-on-surface',
              'transition-standard focus:outline-none focus:ring-1 cursor-pointer',
              'disabled:cursor-not-allowed disabled:bg-transparent disabled:border-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]',
              hasError
                ? 'border-error focus:border-error focus:ring-error'
                : isSuccess
                ? 'border-success focus:border-success focus:ring-success'
                : 'border-outline hover:border-on-surface focus:border-primary focus:ring-primary',
              className
            )}
            {...props}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value} className="bg-surface text-on-surface">
                {option.label}
              </option>
            ))}
          </select>

          <div
            className={cn(
              'pointer-events-none absolute inset-y-0 right-0 flex items-center pr-[var(--space-3)] gap-[var(--space-2)]',
              disabled
                ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                : 'text-on-surface-variant'
            )}
            aria-hidden="true"
          >
            {hasError && !isSuccess && <Icon name="error" size="sm" className="text-error" />}
            {isSuccess && !hasError && <Icon name="check_circle" size="sm" className="text-success" />}
            <Icon name="expand_more" />
          </div>
        </div>

        {hasError && (
          <p
            id={errorId}
            role="alert"
            className="flex items-center gap-[var(--space-1)] px-[var(--space-4)] type-caption text-error"
          >
            <Icon name="error" size="sm" className="shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {!hasError && helperText && (
          <p
            id={helperId}
            className="px-[var(--space-4)] type-caption text-on-surface-variant"
          >
            {helperText}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = 'Select';

export { Select };
