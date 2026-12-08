import React from 'react';
import { cn } from '@/lib/utils/cn';
import { AppIcon, type AppIconName } from '@/components/icons';

export type ChipVariant = 'filter' | 'assist' | 'input' | 'suggestion';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ChipVariant;
  selected?: boolean;
  leadingIcon?: AppIconName | React.ReactNode;
  showCheck?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
}

const renderLeading = (
  selected: boolean,
  showCheck: boolean,
  leadingIcon?: AppIconName | React.ReactNode
) => {
  if (selected && showCheck) {
    return <AppIcon name="check" size="sm" className="shrink-0" />;
  }
  if (!leadingIcon) return null;
  if (typeof leadingIcon === 'string') {
    return <AppIcon name={leadingIcon as AppIconName} size="sm" className="shrink-0" />;
  }
  return (
    <span
      className="shrink-0 inline-flex items-center justify-center [&_svg]:w-[var(--size-icon-sm)] [&_svg]:h-[var(--size-icon-sm)]"
      aria-hidden="true"
    >
      {leadingIcon}
    </span>
  );
};

const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  (
    {
      className,
      variant = 'filter',
      selected = false,
      leadingIcon,
      showCheck = true,
      onDismiss,
      dismissLabel = 'Remove',
      children,
      disabled = false,
      type = 'button',
      style,
      onClick,
      ...props
    },
    ref
  ) => {
    const surfaceClasses = cn(
      selected
        ? 'bg-secondary-container text-on-secondary-container font-semibold shadow-[inset_0_0_0_1px_color-mix(in_srgb,currentColor_12%,transparent)]'
        : 'bg-surface-container text-on-surface-variant font-medium shadow-[inset_0_0_0_1px_var(--color-outline-variant)] hover:bg-[color-mix(in_srgb,var(--color-on-surface)_8%,transparent)] hover:text-on-surface',
      disabled &&
      (selected
        ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] shadow-none pointer-events-none'
        : 'bg-surface-container text-[color-mix(in_srgb,var(--color-on-surface)_38%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-on-surface)_12%,transparent)] pointer-events-none')
    );

    const iconNode = renderLeading(selected, showCheck && variant !== 'assist', leadingIcon);

    if (onDismiss) {
      return (
        <div
          style={style}
          className={cn(
            'inline-flex items-center h-[var(--size-chip-h)] rounded-full type-label tracking-[-0.005em] transition-all duration-150 ease-out select-none whitespace-nowrap flex-none',
            iconNode ? 'pl-[var(--space-2)]' : 'pl-[var(--space-3)]',
            'pr-[var(--space-1)] gap-[var(--space-1)]',
            surfaceClasses,
            className
          )}
        >
          {onClick ? (
            <button
              ref={ref}
              type={type}
              disabled={disabled}
              aria-pressed={variant === 'filter' ? selected : undefined}
              onClick={onClick}
              className="inline-flex items-center gap-[var(--space-2)] h-full rounded-full state focus-ring touch-target cursor-pointer"
              {...props}
            >
              {iconNode}
              <span>{children}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-[var(--space-2)]">
              {iconNode}
              <span>{children}</span>
            </span>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={onDismiss}
            aria-label={
              typeof children === 'string'
                ? `${dismissLabel} ${children}`
                : dismissLabel
            }
            className="h-6 w-6 rounded-full inline-grid place-items-center text-current hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)] active:scale-90 transition-all duration-150 state focus-ring touch-target cursor-pointer"
          >
            <AppIcon name="close" size="xs" />
          </button>
        </div>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        aria-pressed={variant === 'filter' ? selected : undefined}
        onClick={onClick}
        style={style}
        className={cn(
          'inline-flex items-center justify-center h-[var(--size-chip-h)] rounded-full gap-[var(--space-2)] type-label tracking-[-0.005em] transition-all duration-150 ease-out enabled:active:scale-[0.97] select-none whitespace-nowrap flex-none state focus-ring touch-target cursor-pointer',
          iconNode ? 'pl-[var(--space-2)] pr-[var(--space-3)]' : 'px-[var(--space-3)]',
          surfaceClasses,
          className
        )}
        {...props}
      >
        {iconNode}
        <span>{children}</span>
      </button>
    );
  }
);

Chip.displayName = 'Chip';

export interface ChipGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  wrap?: boolean;
}

const ChipGroup: React.FC<ChipGroupProps> = ({
  wrap = false,
  className,
  children,
  ...props
}) => (
  <div
    role="group"
    className={cn(
      'flex items-center gap-[var(--space-2)]',
      wrap ? 'flex-wrap' : 'overflow-x-auto custom-scrollbar pb-[var(--space-1)]',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export { Chip, ChipGroup };