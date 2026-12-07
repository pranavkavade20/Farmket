import React, { useId } from 'react';
import { cn } from '@/lib/utils/cn';

export type SwitchSize = 'sm' | 'md' | 'responsive';

export interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  size?: SwitchSize;
}

const switchTrackSizes: Record<SwitchSize, string> = {
  sm: 'h-5 w-9',
  md: 'h-8 w-[52px]',
  responsive: 'h-6 w-11 min-[840px]:h-5 min-[840px]:w-9 min-[1536px]:h-6 min-[1536px]:w-11',
};

const switchThumbCheckedSizes: Record<SwitchSize, string> = {
  sm: 'h-3.5 w-3.5 translate-x-[17px]',
  md: 'h-6 w-6 translate-x-[22px]',
  responsive:
    'h-4 w-4 translate-x-[22px] min-[840px]:h-3.5 min-[840px]:w-3.5 min-[840px]:translate-x-[17px] min-[1536px]:h-4 min-[1536px]:w-4 min-[1536px]:translate-x-[22px]',
};

const switchThumbUncheckedSizes: Record<SwitchSize, string> = {
  sm: 'h-3 w-3 translate-x-[2px]',
  md: 'h-4 w-4 translate-x-[6px]',
  responsive:
    'h-3 w-3 translate-x-[4px] min-[840px]:h-3 min-[840px]:w-3 min-[840px]:translate-x-[2px] min-[1536px]:h-3 min-[1536px]:w-3 min-[1536px]:translate-x-[4px]',
};

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  (
    {
      checked = false,
      onChange,
      label,
      description,
      size = 'md',
      disabled = false,
      className,
      id,
      type = 'button',
      ...props
    },
    ref
  ) => {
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
            ? cn(
                'flex items-center justify-between text-left',
                size === 'md' ? 'gap-[var(--space-4)]' : 'gap-[var(--space-2)]'
              )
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
            'group relative inline-flex items-center shrink-0 rounded-full border-2 transition-[background-color,border-color] duration-[var(--motion-fast)] ease-[var(--ease-standard)] focus-ring touch-target',
            switchTrackSizes[size],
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
          {/* Thumb (symmetrically inset inside track across sizes) */}
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none inline-block rounded-full transition-[transform,width,height,background-color] duration-[var(--motion-fast)] ease-[var(--ease-standard)]',
              checked ? switchThumbCheckedSizes[size] : switchThumbUncheckedSizes[size],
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
