import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';

export interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
}

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ checked = false, onChange, label, description, disabled = false, className, id, type = 'button', ...props }, ref) => {
    const generatedId = useId();
    const switchId = id ?? generatedId;
    const hasText = Boolean(label || description);

    const handleClick = () => {
      if (!disabled) {
        onChange?.(!checked);
      }
    };

    return (
      <div
        className={cn(
          hasText
            ? 'flex items-center justify-between gap-[var(--space-4)] text-left'
            : 'inline-flex items-center',
          className
        )}
      >
        {hasText && (
          <label
            htmlFor={switchId}
            className={cn(
              'flex flex-col min-w-0 select-none',
              disabled ? 'cursor-not-allowed' : 'cursor-pointer'
            )}
          >
            {label && (
              <span
                className={cn(
                  'type-label',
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
                  'type-caption mt-0.5',
                  disabled
                    ? 'text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                    : 'text-on-surface-variant'
                )}
              >
                {description}
              </span>
            )}
          </label>
        )}

        <button
          ref={ref}
          id={switchId}
          type={type}
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={handleClick}
          className={cn(
            'group relative inline-flex items-center shrink-0 h-8 w-[52px] rounded-full border-2 transition-[background-color,border-color] duration-[var(--motion-fast)] ease-[var(--ease-standard)] focus-ring touch-target',
            disabled ? 'cursor-not-allowed' : 'cursor-pointer',
            disabled
              ? checked
                ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] border-transparent'
                : 'bg-[color-mix(in_srgb,var(--color-surface-variant)_12%,transparent)] border-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)]'
              : checked
              ? 'bg-primary border-primary'
              : 'bg-surface-variant border-outline'
          )}
          {...props}
        >
          {/* Thumb (16px off -> 24px on, symmetrical inset inside 52x32 track) */}
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none inline-block rounded-full transition-[transform,width,height,background-color] duration-[var(--motion-fast)] ease-[var(--ease-standard)]',
              checked ? 'h-6 w-6 translate-x-[22px]' : 'h-4 w-4 translate-x-[6px]',
              disabled
                ? checked
                  ? 'bg-surface'
                  : 'bg-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)]'
                : checked
                ? 'bg-on-primary'
                : 'bg-outline group-hover:bg-on-surface-variant'
            )}
          />
        </button>
      </div>
    );
  }
);

Switch.displayName = 'Switch';
