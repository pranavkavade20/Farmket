import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Button } from './Button';
import { Icon } from './Icon';

export interface ErrorStateProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode | null;
  tone?: 'neutral' | 'error';
  retryLabel?: string;
  onRetry?: () => void;
  retrying?: boolean;
  action?: React.ReactNode;
  bordered?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = "Couldn't load content",
  description = 'Something interrupted this request. Check your connection and try again.',
  icon,
  tone = 'neutral',
  retryLabel = 'Try again',
  onRetry,
  retrying = false,
  action,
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
    sm: 'w-8 h-8 mb-[var(--space-3)]',
    md: 'w-10 h-10 mb-[var(--space-4)]',
    lg: 'w-12 h-12 mb-[var(--space-4)]',
  };

  const resolvedIcon =
    icon === undefined ? <Icon name="error" className="w-full h-full" /> : icon;

  return (
    <div
      role="alert"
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
            tone === 'error' ? 'text-error' : 'text-on-surface-variant'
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
      {(action || onRetry) && (
        <div className="mt-[var(--space-6)] flex items-center justify-center">
          {action ?? (
            <Button
              variant="primary"
              onClick={onRetry}
              isLoading={retrying}
              leftIcon={<Icon name="refresh" size="sm" />}
            >
              {retryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
