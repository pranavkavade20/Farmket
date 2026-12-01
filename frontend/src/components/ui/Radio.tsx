import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon } from './Icon';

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
                'pointer-events-none absolute -inset-2 rounded-full opacity-0 transition-opacity duration-[var(--motion-fast)]',
                !disabled && 'group-hover:opacity-[var(--state-hover)] peer-focus-visible:opacity-[var(--state-focus)]',
                checked ? 'bg-primary' : hasError ? 'bg-error' : 'bg-on-surface'
              )}
            />
            {/* Material 3 20x20 Radio ring + 10x10 inner dot */}
            <span
              aria-hidden="true"
              className={cn(
                'relative h-5 w-5 rounded-full border-2 grid place-items-center transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)]',
                'peer-focus-visible:outline-[var(--focus-ring)] peer-focus-visible:outline-offset-[var(--focus-offset)]',
                disabled
                  ? 'border-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                  : checked
                  ? hasError
                    ? 'border-error'
                    : 'border-primary'
                  : hasError
                  ? 'border-error'
                  : 'border-outline group-hover:border-on-surface'
              )}
            >
              <span
                className={cn(
                  'h-2.5 w-2.5 rounded-full transition-transform duration-[var(--motion-fast)] ease-[var(--ease-standard)]',
                  checked ? 'scale-100' : 'scale-0',
                  disabled
                    ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                    : hasError
                    ? 'bg-error'
                    : 'bg-primary'
                )}
              />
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
          style={{ font: 'var(--type-caption)', fontWeight: 500 }}
          className={error ? 'text-error' : 'text-on-surface-variant'}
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
          style={{ font: 'var(--type-caption)' }}
          className="flex items-center gap-[var(--space-1)] text-error"
        >
          <Icon name="error" size="sm" className="shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};
