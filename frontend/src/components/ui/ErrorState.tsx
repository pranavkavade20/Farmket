import React from 'react';
import { cn } from '@/lib/utils/cn';
import { useI18n } from '@/i18n/I18nContext';
import { Button } from './Button';
import { AppIcon } from '@/components/icons';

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
  title,
  description,
  icon,
  tone = 'neutral',
  retryLabel,
  onRetry,
  retrying = false,
  action,
  bordered = true,
  className,
  size = 'md',
}) => {
  const { t } = useI18n();
  const resolvedTitle = title ?? t('common.loadErrorTitle');
  const resolvedDescription = description ?? t('common.loadErrorDesc');
  const resolvedRetryLabel = retryLabel ?? t('common.tryAgain');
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

  const resolvedIcon =
    icon === undefined ? <AppIcon name="alert-circle" size={size === 'sm' ? 'xl' : '2xl'} /> : icon;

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
        {resolvedTitle}
      </p>
      {resolvedDescription && (
        <p className="type-body text-on-surface-variant max-w-md mt-[var(--space-2)] m-0">
          {resolvedDescription}
        </p>
      )}
      {(action || onRetry) && (
        <div className="mt-[var(--space-6)] flex items-center justify-center">
          {action ?? (
            <Button
              variant="primary"
              onClick={onRetry}
              isLoading={retrying}
              leftIcon={<AppIcon name="refresh" size="sm" />}
            >
              {resolvedRetryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
