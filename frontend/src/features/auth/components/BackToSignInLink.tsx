import React from 'react';
import { Link } from 'react-router-dom';
import { AppIcon } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { cn } from '@/lib/utils/cn';

export interface BackToSignInLinkProps {
  label?: string;
  className?: string;
}

export const BackToSignInLink: React.FC<BackToSignInLinkProps> = ({
  label,
  className,
}) => {
  const { t } = useI18n();
  return (
    <div className={cn('pt-1 text-center', className)}>
      <Link
        to="/login"
        className="relative inline-flex items-center justify-center gap-1.5 min-h-[var(--size-control-h)] px-4 rounded-full type-label text-brand-text hover:text-primary state focus-ring touch-target transition-standard"
      >
        <AppIcon name="arrow-left" size="sm" />
        <span>{label ?? t('auth.backToSignIn')}</span>
      </Link>
    </div>
  );
};
