import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';
import { AppIcon } from '@/components/icons';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  isSuccess?: boolean;
  selectSize?: 'sm' | 'md' | 'lg';
  options: { label: string; value: string | number }[];
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      isSuccess,
      selectSize = 'md',
      options,
      id,
      disabled,
      style,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const hasError = Boolean(error);
    const errorId = hasError ? `${selectId}-error` : undefined;
    const helperId = !hasError && helperText ? `${selectId}-helper` : undefined;
    const showStatusIcon = hasError || isSuccess;

    const sizeClasses: Record<NonNullable<SelectProps['selectSize']>, string> = {
      sm: 'h-[var(--size-control-h)] px-[var(--space-3)] type-body',
      md: 'h-[var(--size-field-h)] px-[var(--space-4)] type-body-large',
      lg: 'h-[calc(var(--size-field-h)+var(--space-2))] px-[var(--space-4)] type-body-large',
    };

    return (
      <div className="group w-full flex flex-col gap-[var(--space-1)] text-left">
        {label && (
          <label
            htmlFor={selectId}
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
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            aria-invalid={hasError ? 'true' : undefined}
            aria-describedby={errorId ?? helperId}
            style={style}
            className={cn(
              'block w-full appearance-none rounded-xl border bg-surface-container text-on-surface',
              'transition-all duration-150 ease-out focus:bg-surface focus:outline-none focus-visible:outline-none focus:ring-1 cursor-pointer',
              'disabled:cursor-not-allowed disabled:bg-surface-container disabled:border-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] disabled:text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]',
              sizeClasses[selectSize],
              showStatusIcon ? 'pr-16' : 'pr-11',
              hasError
                ? 'bg-surface border-error focus:border-error focus:ring-error'
                : isSuccess
                  ? 'border-success focus:border-success focus:ring-success'
                  : 'border-outline-variant hover:border-outline focus:border-primary focus:ring-primary',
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
            {hasError && <AppIcon name="alert-circle" size="sm" className="text-error" />}
            {isSuccess && !hasError && <AppIcon name="check-circle" size="sm" className="text-success" />}
            <AppIcon
              name="chevron-down"
              size="sm"
              className="transition-colors duration-150 group-focus-within:text-primary"
            />
          </div>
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
Select.displayName = 'Select';

export { Select };