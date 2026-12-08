import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface ProgressBarProps {
  value: number;
  label?: React.ReactNode;
  secondaryLabel?: React.ReactNode;
  showValue?: boolean;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'primary' | 'success' | 'warning';
  ariaLabel?: string;
  className?: string;
}

const sizeClasses: Record<NonNullable<ProgressBarProps['size']>, string> = {
  sm: 'h-1.5',
  md: 'h-2',
  lg: 'h-2.5',
};

const toneClasses: Record<NonNullable<ProgressBarProps['tone']>, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
};

const toneTextClasses: Record<NonNullable<ProgressBarProps['tone']>, string> = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
};

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  label,
  secondaryLabel,
  showValue = false,
  size = 'md',
  tone = 'primary',
  ariaLabel = 'Progress',
  className,
}) => {
  const safeValue = Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 0;

  return (
    <div className={cn('w-full space-y-[var(--space-2)] min-w-0', className)}>
      {(label || secondaryLabel || showValue) && (
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] type-caption min-w-0">
          <div className="min-w-0 flex-1 text-on-surface font-semibold tracking-[-0.005em]">
            {label}
          </div>
          <div className="shrink-0 flex items-center gap-[var(--space-2)] text-on-surface-variant tabular-nums">
            {secondaryLabel}
            {showValue && (
              <span className={cn('font-semibold tabular-nums', toneTextClasses[tone])}>
                {safeValue}%
              </span>
            )}
          </div>
        </div>
      )}

      <div
        className={cn(
          'w-full bg-surface-container shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-on-surface)_6%,transparent)] rounded-full overflow-hidden',
          sizeClasses[size]
        )}
        role="progressbar"
        aria-valuenow={safeValue}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={ariaLabel}
      >
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-[var(--motion-base)] ease-[var(--ease-standard)]',
            toneClasses[tone]
          )}
          style={{ width: `${safeValue}%` }}
        />
      </div>
    </div>
  );
};

export default ProgressBar;