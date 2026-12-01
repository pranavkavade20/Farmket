import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Button, type ButtonVariant } from './Button';
import { Icon } from './Icon';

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
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

function renderAction(
  action?: React.ReactNode | EmptyStateActionConfig,
  defaultVariant: ButtonVariant = 'filled'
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
  className,
  size = 'md',
}) => {
  const padClasses = {
    sm: 'py-[var(--space-8)] px-[var(--space-4)]',
    md: 'py-[var(--space-12)] px-[var(--space-6)]',
    lg: 'py-[var(--space-16)] px-[var(--space-6)]',
  };

  const iconVariantClasses = {
    neutral: 'text-on-surface-variant',
    brand: 'text-primary',
    warning: 'text-warning',
    danger: 'text-error',
  };

  const renderedAction = renderAction(action, 'filled');
  const renderedSecondaryAction = renderAction(secondaryAction, 'outlined');

  const resolvedIcon =
    icon === undefined ? <Icon name="inventory_2" className="w-12 h-12" /> : icon;

  return (
    <div
      role="status"
      className={cn(
        'w-full flex flex-col items-center justify-center text-center rounded-[var(--radius-card)] bg-surface border border-outline-variant min-w-0',
        padClasses[size],
        className
      )}
    >
      {resolvedIcon && (
        <div
          aria-hidden="true"
          className={cn(
            'w-12 h-12 flex items-center justify-center mb-[var(--space-4)] shrink-0 [&>svg]:size-full',
            iconVariantClasses[iconVariant]
          )}
        >
          {resolvedIcon}
        </div>
      )}
      <h3 className="[font:var(--type-title)] text-on-surface m-0 max-w-md">
        {title}
      </h3>
      {description && (
        <p className="[font:var(--type-body)] text-on-surface-variant max-w-md mt-[var(--space-2)] m-0">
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
