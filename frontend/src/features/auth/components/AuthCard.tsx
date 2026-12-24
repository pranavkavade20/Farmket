import React from 'react';
import { Link } from 'react-router-dom';
import { AppIcon } from '@/components/icons';
import { FarmketLogo } from '@/components/common';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';

export interface AuthCardProps {
  children: React.ReactNode;
  showLogo?: boolean;
  className?: string;
}

/**
 * Primary Meta-inspired elevated surface card used across all auth flows.
 * Pairs crisp hairline borders, generous rounded corners, and light/dark Farmket logo lockup.
 */
export const AuthCard: React.FC<AuthCardProps> = ({
  children,
  showLogo = true,
  className,
}) => (
  <div
    className={cn(
      'w-full bg-surface border border-outline-variant/90 rounded-[22px] p-6 min-[600px]:p-8 shadow-e2 transition-colors',
      className
    )}
  >
    {showLogo && (
      <div className="flex justify-center mb-5">
        <FarmketLogo
          size="lg"
          className="py-1 px-2.5 rounded-[var(--radius-md)]"
        />
      </div>
    )}
    {children}
  </div>
);

export interface AuthCompanionCardProps {
  prompt: React.ReactNode;
  actionLabel: string;
  to: string;
  className?: string;
}

/**
 * Secondary companion action card directly beneath the primary auth card
 * (classic Instagram Web "Don't have an account? Sign up" stacked pattern).
 */
export const AuthCompanionCard: React.FC<AuthCompanionCardProps> = ({
  prompt,
  actionLabel,
  to,
  className,
}) => (
  <div
    className={cn(
      'w-full mt-3 bg-surface border border-outline-variant/90 rounded-[18px] px-6 py-4 text-center shadow-e1 transition-colors',
      className
    )}
  >
    <p className="type-body text-on-surface-variant m-0">
      {prompt}{' '}
      <Link
        to={to}
        className="font-semibold text-brand-text hover:text-primary hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring transition-standard"
      >
        {actionLabel}
      </Link>
    </p>
  </div>
);

export interface AuthDividerProps {
  label?: string;
  className?: string;
}

/**
 * Crisp Meta-style horizontal divider with centered uppercase micro-label ("OR").
 */
export const AuthDivider: React.FC<AuthDividerProps> = ({
  label,
  className,
}) => {
  const { t } = useI18n();
  return (
    <div
      className={cn('relative flex items-center gap-4 my-5 select-none', className)}
      role="separator"
      aria-orientation="horizontal"
    >
      <span className="h-px flex-1 bg-outline-variant" />
      <span className="type-label-small font-semibold tracking-[0.08em] text-on-surface-variant uppercase">
        {label ?? t('common.or')}
      </span>
      <span className="h-px flex-1 bg-outline-variant" />
    </div>
  );
};

export interface AuthTrustFooterProps {
  text?: string;
  className?: string;
}

/**
 * Subtle WhatsApp Web inspired security cue anchored inside or below an auth card.
 */
export const AuthTrustFooter: React.FC<AuthTrustFooterProps> = ({
  text,
  className,
}) => {
  const { t } = useI18n();
  return (
    <div
      className={cn(
        'mt-5 pt-4 border-t border-outline-variant/70 flex items-center justify-center gap-1.5 type-caption text-on-surface-variant',
        className
      )}
    >
      <AppIcon name="lock" size="xs" className="text-brand-text shrink-0" />
      <span>{text ?? t('auth.defaultTrustFooter')}</span>
    </div>
  );
};
