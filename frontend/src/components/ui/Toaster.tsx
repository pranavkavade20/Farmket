import React from 'react';
import { Toaster as Sonner } from 'sonner';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/utils/cn';
import { IconButton } from './IconButton';

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({
  position = 'top-center',
  duration = 5000,
  toastOptions,
  icons,
  ...props
}: ToasterProps) => {
  return (
    <Sonner
      position={position}
      duration={duration}
      className="toaster group"
      icons={{
        success: <AppIcon name="check-circle" size="md" />,
        info: <AppIcon name="info" size="md" />,
        warning: <AppIcon name="warning" size="md" />,
        error: <AppIcon name="alert-circle" size="md" />,
        loading: <AppIcon name="loader" size="md" />,
        close: <AppIcon name="close" size="sm" />,
        ...icons,
      }}
      toastOptions={{
        ...toastOptions,
        classNames: {
          toast:
            'group toast group-[.toaster]:min-h-[var(--size-search-h)] group-[.toaster]:px-[var(--space-4)] group-[.toaster]:py-[var(--space-3)] group-[.toaster]:rounded-2xl group-[.toaster]:bg-inverse-surface group-[.toaster]:text-inverse-on-surface group-[.toaster]:border group-[.toaster]:border-[color-mix(in_srgb,currentColor_12%,transparent)] group-[.toaster]:shadow-e3',
          title:
            'group-[.toast]:text-inverse-on-surface group-[.toast]:font-semibold group-[.toast]:tracking-[-0.01em]',
          description:
            'group-[.toast]:text-inverse-on-surface group-[.toast]:opacity-85 group-[.toast]:leading-snug',
          actionButton:
            'group-[.toast]:bg-[color-mix(in_srgb,currentColor_10%,transparent)] group-[.toast]:text-inverse-primary group-[.toast]:h-[var(--size-control-sm-h)] group-[.toast]:px-[var(--space-3)] group-[.toast]:rounded-xl group-[.toast]:font-semibold group-[.toast]:transition-all group-[.toast]:duration-150 group-[.toast]:active:scale-95',
          cancelButton:
            'group-[.toast]:bg-transparent group-[.toast]:text-inverse-on-surface group-[.toast]:opacity-80 group-[.toast]:hover:opacity-100 group-[.toast]:h-[var(--size-control-sm-h)] group-[.toast]:px-[var(--space-3)] group-[.toast]:rounded-xl group-[.toast]:font-medium',
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  );
};

export interface SnackbarProps {
  open: boolean;
  message: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
  className?: string;
}

export const Snackbar: React.FC<SnackbarProps> = ({
  open,
  message,
  actionLabel,
  onAction,
  onClose,
  className,
}) => {
  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center justify-between gap-[var(--space-3)] min-h-[var(--size-search-h)] px-[var(--space-4)] py-[var(--space-2)] rounded-2xl border border-[color-mix(in_srgb,currentColor_12%,transparent)] type-body bg-inverse-surface text-inverse-on-surface shadow-e3',
        className
      )}
    >
      <span className="flex-1 min-w-0 font-medium leading-snug">{message}</span>
      <div className="flex items-center gap-[var(--space-1)] shrink-0">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center justify-center h-[var(--size-control-sm-h)] px-[var(--space-3)] rounded-xl type-label font-semibold text-inverse-primary hover:bg-[color-mix(in_srgb,currentColor_10%,transparent)] active:scale-95 transition-all duration-150 ease-out state focus-ring touch-target cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
        {onClose && (
          <IconButton
            icon="close"
            size="sm"
            label="Dismiss notification"
            onClick={onClose}
            className="rounded-full text-inverse-on-surface opacity-75 hover:opacity-100 hover:bg-[color-mix(in_srgb,currentColor_10%,transparent)] active:scale-95 transition-standard -mr-1"
          />
        )}
      </div>
    </div>
  );
};

export { Toaster };