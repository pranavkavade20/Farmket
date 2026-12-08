import React from 'react';
import { AppIcon, Badge, type BadgeVariant, type AppIconName } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

export interface AuthCardHeaderProps {
  badgeLabel: string;
  badgeIcon: AppIconName;
  badgeVariant?: BadgeVariant;
  heroIcon?: AppIconName;
  heroTone?: 'primary' | 'error';
  title: string;
  description?: React.ReactNode;
  className?: string;
}

export const AuthCardHeader: React.FC<AuthCardHeaderProps> = ({
  badgeLabel,
  badgeIcon,
  badgeVariant = 'brand',
  heroIcon,
  heroTone = 'primary',
  title,
  description,
  className,
}) => (
  <div className={cn('text-center', className)}>
    <div className="flex justify-center mb-[var(--space-3)]">
      <Badge
        variant={badgeVariant}
        size="md"
        icon={<AppIcon name={badgeIcon} size="sm" />}
      >
        {badgeLabel}
      </Badge>
    </div>

    {heroIcon && (
      <div className="mb-[var(--space-4)] flex justify-center">
        <div
          className={cn(
            'h-14 w-14 rounded-[var(--radius-panel)] flex items-center justify-center',
            heroTone === 'error'
              ? 'bg-error-container text-error'
              : 'bg-primary-container text-on-primary-container'
          )}
          aria-hidden="true"
        >
          <AppIcon name={heroIcon} size="xl" />
        </div>
      </div>
    )}

    <h1 className="type-headline text-on-surface mb-[var(--space-2)] m-0">
      {title}
    </h1>

    {description && (
      <p className="type-body text-on-surface-variant mb-[var(--space-6)] max-w-sm mx-auto m-0">
        {description}
      </p>
    )}
  </div>
);
