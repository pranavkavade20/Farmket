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
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const RetryIcon: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className="w-[var(--size-icon-sm)] h-[var(--size-icon-sm)] shrink-0"
  >
    <path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
  </svg>
);

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = "Couldn't load content",
  description = 'Something interrupted this request. Check your connection and try again.',
  icon,
  tone = 'neutral',
  retryLabel = 'Try again',
  onRetry,
  retrying = false,
  action,
  className,
  size = 'md',
}) => {
  const padClasses = {
    sm: 'py-[var(--space-8)] px-[var(--space-4)]',
    md: 'py-[var(--space-12)] px-[var(--space-6)]',
    lg: 'py-[var(--space-16)] px-[var(--space-6)]',
  };

  const resolvedIcon =
    icon === undefined ? <Icon name="error" className="w-12 h-12" /> : icon;

  return (
    <div
      role="alert"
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
            tone === 'error' ? 'text-error' : 'text-on-surface-variant'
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
      {(action || onRetry) && (
        <div className="mt-[var(--space-6)] flex items-center justify-center">
          {action ?? (
            <Button
              variant="filled"
              onClick={onRetry}
              isLoading={retrying}
              leftIcon={<RetryIcon />}
            >
              {retryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
