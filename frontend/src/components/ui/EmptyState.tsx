import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Button, type ButtonVariant } from './Button';
import { AppIcon } from '@/components/icons';

export interface EmptyStateActionConfig {
  label: string;
  onClick?: () => void;
  variant?: ButtonVariant;
  icon?: React.ReactNode;
}

export interface EmptyStateProps {
  icon?: React.ReactNode | null;
  iconVariant?: 'brand' | 'neutral' | 'warning' | 'danger';
  title: string;
  description?: string;
  action?: React.ReactNode | EmptyStateActionConfig;
  secondaryAction?: React.ReactNode | EmptyStateActionConfig;
  bordered?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

function renderAction(
  action?: React.ReactNode | EmptyStateActionConfig,
  defaultVariant: ButtonVariant = 'primary'
) {
  if (!action) return null;
  if (React.isValidElement(action)) return action;
  if (typeof action === 'object' && 'label' in action) {
    const config = action as EmptyStateActionConfig;
    return (
      <Button
        variant={config.variant || defaultVariant}
        onClick={config.onClick}
        leftIcon={config.icon}
      >
        {config.label}
      </Button>
    );
  }
  return action as React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  iconVariant = 'neutral',
  title,
  description,
  action,
  secondaryAction,
  bordered = true,
  className,
  size = 'md',
}) => {
  const padClasses = {
    sm: 'py-[var(--space-8)] px-[var(--space-4)]',
    md: 'py-[var(--space-12)] px-[var(--space-6)]',
    lg: 'py-[var(--space-16)] px-[var(--space-6)]',
  };

  const iconSizes = {
    sm: 'w-7 h-7 mb-[var(--space-3)]',
    md: 'w-8 h-8 mb-[var(--space-4)]',
    lg: 'w-8 h-8 mb-[var(--space-4)]',
  };

  const iconVariantClasses = {
    neutral: 'text-on-surface-variant',
    brand: 'text-primary',
    warning: 'text-warning',
    danger: 'text-error',
  };

  const renderedAction = renderAction(action, 'primary');
  const renderedSecondaryAction = renderAction(secondaryAction, 'outline');

  const resolvedIcon =
    icon === undefined ? <AppIcon name="package" size={size === 'sm' ? 'xl' : '2xl'} /> : icon;

  return (
    <div
      className={cn(
        'w-full flex flex-col items-center justify-center text-center min-w-0',
        bordered &&
          'rounded-[var(--radius-card)] bg-surface border border-outline-variant [[data-card]_&]:border-0 [[data-card]_&]:bg-transparent',
        padClasses[size],
        className
      )}
    >
      {resolvedIcon && (
        <div
          aria-hidden="true"
          className={cn(
            'flex items-center justify-center shrink-0 [&>svg]:size-full',
            iconSizes[size],
            iconVariantClasses[iconVariant]
          )}
        >
          {resolvedIcon}
        </div>
      )}
      <p className="type-title text-on-surface m-0 max-w-md">
        {title}
      </p>
      {description && (
        <p className="type-body text-on-surface-variant max-w-md mt-[var(--space-2)] m-0">
          {description}
        </p>
      )}
      {(renderedAction || renderedSecondaryAction) && (
        <div className="mt-[var(--space-6)] flex flex-wrap items-center justify-center gap-[var(--space-3)]">
          {renderedAction}
          {renderedSecondaryAction}
        </div>
      )}
    </div>
  );
};
