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
  md: 'h-7 w-12',
  responsive: 'h-6 w-11 min-[840px]:h-5 min-[840px]:w-9 min-[1536px]:h-6 min-[1536px]:w-11',
};

const switchThumbBaseSizes: Record<SwitchSize, string> = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  responsive: 'h-5 w-5 min-[840px]:h-4 min-[840px]:w-4 min-[1536px]:h-5 min-[1536px]:w-5',
};

const switchThumbCheckedPositions: Record<SwitchSize, string> = {
  sm: 'translate-x-[18px]',
  md: 'translate-x-[22px]',
  responsive:
    'translate-x-[22px] min-[840px]:translate-x-[18px] min-[1536px]:translate-x-[22px]',
};

const switchThumbUncheckedPositions: Record<SwitchSize, string> = {
  sm: 'translate-x-[2px]',
  md: 'translate-x-[2px]',
  responsive: 'translate-x-[2px]',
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
            'group relative inline-flex items-center shrink-0 rounded-full transition-colors duration-150 ease-out focus-ring touch-target',
            switchTrackSizes[size],
            disabled ? 'cursor-not-allowed' : 'cursor-pointer',
            disabled
              ? checked
                ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_18%,transparent)]'
                : 'bg-[color-mix(in_srgb,var(--color-on-surface)_10%,transparent)]'
              : checked
                ? 'bg-primary hover:bg-primary-hover'
                : 'bg-[color-mix(in_srgb,var(--color-on-surface)_22%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-on-surface)_30%,transparent)]'
          )}
          {...props}
        >
          {/* Meta Web pill thumb */}
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none inline-block rounded-full shadow-e1 transition-transform duration-150 ease-out',
              !disabled && 'group-active:scale-95',
              switchThumbBaseSizes[size],
              checked
                ? switchThumbCheckedPositions[size]
                : switchThumbUncheckedPositions[size],
              disabled
                ? 'bg-surface opacity-80'
                : checked
                  ? 'bg-on-primary'
                  : 'bg-surface'
            )}
          />
        </button>
      </div>
    );
  }
);

Switch.displayName = 'Switch';