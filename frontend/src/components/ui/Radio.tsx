import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';
import { AppIcon } from '@/components/icons';

export interface RadioProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: string;
}

export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  ({ checked = false, onChange, label, description, error, className, disabled = false, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hasError = Boolean(error);
    const errorId = hasError ? `${inputId}-error` : undefined;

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
              ref={ref}
              id={inputId}
              type="radio"
              checked={checked}
              disabled={disabled}
              aria-invalid={hasError ? 'true' : undefined}
              aria-describedby={errorId}
              onChange={handleChange}
              className="sr-only peer"
              {...props}
            />
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -inset-1.5 rounded-full opacity-0 transition-opacity duration-[var(--motion-fast)]',
                !disabled &&
                'group-hover:opacity-[var(--state-hover)] peer-focus-visible:opacity-[var(--state-focus)]',
                checked ? 'bg-primary' : hasError ? 'bg-error' : 'bg-on-surface'
              )}
            />
            {/* Meta Web 20x20 filled circular radio with crisp inner dot */}
            <span
              aria-hidden="true"
              className={cn(
                'relative h-5 w-5 rounded-full border-2 grid place-items-center transition-all duration-150 ease-out',
                !disabled && 'group-active:scale-90',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-solid peer-focus-visible:outline-primary peer-focus-visible:outline-offset-2',
                disabled
                  ? checked
                    ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] border-transparent'
                    : 'bg-surface-container border-[color-mix(in_srgb,var(--color-on-surface)_24%,transparent)]'
                  : checked
                    ? hasError
                      ? 'bg-error border-error'
                      : 'bg-primary border-primary'
                    : hasError
                      ? 'bg-surface border-error'
                      : 'bg-surface border-outline group-hover:border-on-surface'
              )}
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full transition-transform duration-150 ease-out',
                  checked ? 'scale-100' : 'scale-0',
                  disabled
                    ? 'bg-surface'
                    : hasError
                      ? 'bg-on-error'
                      : 'bg-on-primary'
                )}
              />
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

Radio.displayName = 'Radio';

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps {
  name?: string;
  label?: React.ReactNode;
  value?: string;
  onChange?: (value: string) => void;
  options?: RadioOption[];
  orientation?: 'vertical' | 'horizontal';
  error?: string;
  helperText?: string;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export const RadioGroup: React.FC<RadioGroupProps> = ({
  name,
  label,
  value,
  onChange,
  options,
  orientation = 'vertical',
  error,
  helperText,
  disabled = false,
  className,
  children,
}) => {
  const generatedName = useId();
  const groupName = name ?? generatedName;
  const labelId = useId();

  return (
    <div
      role="radiogroup"
      aria-labelledby={label ? labelId : undefined}
      className={cn('flex flex-col gap-[var(--space-2)] text-left', className)}
    >
      {label && (
        <span
          id={labelId}
          className={cn(
            'type-label-medium font-semibold tracking-[-0.005em] px-0.5',
            error ? 'text-error' : 'text-on-surface-variant'
          )}
        >
          {label}
        </span>
      )}

      <div
        className={cn(
          'flex gap-[var(--space-3)]',
          orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap gap-[var(--space-4)]'
        )}
      >
        {options
          ? options.map((opt) => (
            <Radio
              key={opt.value}
              name={groupName}
              value={opt.value}
              checked={value === opt.value}
              disabled={disabled || opt.disabled}
              label={opt.label}
              description={opt.description}
              onChange={() => onChange?.(opt.value)}
            />
          ))
          : children}
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-center gap-[var(--space-1)] type-caption font-medium text-error px-0.5 m-0"
        >
          <AppIcon name="alert-circle" size="sm" className="shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="type-caption text-on-surface-variant px-0.5 m-0">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};