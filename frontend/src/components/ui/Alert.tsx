import React from 'react';
import { cn } from '@/lib/utils/cn';
import { AppIcon } from '@/components/icons';
import { IconButton } from './IconButton';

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
    container: 'bg-info-container text-on-info-container',
    textClass: 'text-on-info-container',
    iconClass: 'text-on-info-container',
    iconName: 'info' as const,
  },
  success: {
    container: 'bg-success-container text-on-success-container',
    textClass: 'text-on-success-container',
    iconClass: 'text-on-success-container',
    iconName: 'check-circle' as const,
  },
  warning: {
    container: 'bg-warning-container text-on-warning-container',
    textClass: 'text-on-warning-container',
    iconClass: 'text-on-warning-container',
    iconName: 'warning' as const,
  },
  danger: {
    container: 'bg-error-container text-on-error-container',
    textClass: 'text-on-error-container',
    iconClass: 'text-on-error-container',
    iconName: 'alert-circle' as const,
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
        'relative w-full rounded-[var(--radius-card)] p-[var(--space-4)] flex gap-[var(--space-3)] items-start min-w-0',
        config.container,
        className
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          'mt-0.5 shrink-0',
          config.iconClass
        )}
      >
        {icon ?? <AppIcon name={config.iconName} size="nav" />}
      </div>
      <div className="flex-1 min-w-0">
        {title && (
          <p className={cn('type-label font-medium mb-[var(--space-1)] m-0', config.textClass)}>
            {title}
          </p>
        )}
        {children && (
          <div className={cn('type-body', config.textClass)}>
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
        <IconButton
          icon="close"
          size="sm"
          label="Dismiss alert"
          onClick={onClose}
          className={cn('-mr-1.5 -mt-1.5 opacity-80 hover:opacity-100', config.textClass)}
        />
      )}
    </div>
  );
};
