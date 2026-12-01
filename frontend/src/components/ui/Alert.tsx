import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Icon } from './Icon';

export interface AlertProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  onClose?: () => void;
  action?: React.ReactNode;
  className?: string;
}

const variantConfig = {
  info: {
    container: 'bg-secondary-container text-on-secondary-container border-outline-variant',
    textClass: 'text-on-secondary-container',
    iconClass: 'text-primary',
    iconName: 'info' as const,
  },
  success: {
    container: 'bg-success-container text-on-surface border-outline-variant',
    textClass: 'text-on-surface',
    iconClass: 'text-success',
    iconName: 'check_circle' as const,
  },
  warning: {
    container: 'bg-warning-container text-on-surface border-outline-variant',
    textClass: 'text-on-surface',
    iconClass: 'text-warning',
    iconName: 'warning' as const,
  },
  danger: {
    container: 'bg-error-container text-on-surface border-outline-variant',
    textClass: 'text-on-surface',
    iconClass: 'text-error',
    iconName: 'error' as const,
  },
};

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  icon,
  onClose,
  action,
  className,
}) => {
  const config = variantConfig[variant];

  return (
    <div
      role="alert"
      className={cn(
        'relative w-full rounded-[var(--radius-card)] border p-[var(--space-4)] flex gap-[var(--space-3)] items-start min-w-0',
        config.container,
        className
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          'mt-0.5 shrink-0 [&>svg]:w-5 [&>svg]:h-5',
          config.iconClass
        )}
      >
        {icon ?? <Icon name={config.iconName} />}
      </div>
      <div className="flex-1 min-w-0">
        {title && (
          <h5 className={cn('[font:var(--type-label)] mb-[var(--space-1)] m-0', config.textClass)}>
            {title}
          </h5>
        )}
        {children && (
          <div className={cn('[font:var(--type-body)] leading-relaxed', config.textClass)}>
            {children}
          </div>
        )}
        {action && (
          <div className="mt-[var(--space-3)] flex flex-wrap items-center gap-[var(--space-2)]">
            {action}
          </div>
        )}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="state touch-target focus-ring shrink-0 w-8 h-8 -mr-1 -mt-1 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          aria-label="Dismiss alert"
        >
          <Icon name="close" size="sm" />
        </button>
      )}
    </div>
  );
};
