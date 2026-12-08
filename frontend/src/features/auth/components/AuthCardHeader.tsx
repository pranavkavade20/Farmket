import React from 'react';
import { AppIcon, Badge, type BadgeVariant, type AppIconName } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

export interface AuthCardHeaderProps {
  badgeLabel?: string;
  badgeIcon?: AppIconName;
  badgeVariant?: BadgeVariant;
  heroIcon?: AppIconName;
  heroTone?: 'primary' | 'success' | 'error';
  title: string;
  description?: React.ReactNode;
  className?: string;
}

/**
 * Meta-inspired auth card header: clean circular emblem (WhatsApp/Instagram recovery style),
 * crisp tight-tracked title, and scannable subtitle.
 */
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
    {badgeLabel && (
      <div className="flex justify-center mb-3">
        <Badge
          variant={badgeVariant}
          size="sm"
          shape="pill"
          icon={badgeIcon ? <AppIcon name={badgeIcon} size="xs" /> : undefined}
        >
          {badgeLabel}
        </Badge>
      </div>
    )}

    {heroIcon && (
      <div className="mb-4 flex justify-center">
        <div
          className={cn(
            'relative h-16 w-16 rounded-full flex items-center justify-center border transition-standard',
            heroTone === 'error'
              ? 'bg-error-container text-on-error-container border-error/25 ring-4 ring-error/10'
              : heroTone === 'success'
                ? 'bg-success-container text-on-success-container border-primary/25 ring-4 ring-primary/12'
                : 'bg-primary-container text-on-primary-container border-primary/20 ring-4 ring-primary/10'
          )}
          aria-hidden="true"
        >
          <AppIcon
            name={heroIcon}
            size="xl"
            filled={heroIcon === 'verified'}
          />
        </div>
      </div>
    )}

    <h1 className="text-[22px] min-[600px]:text-[24px] leading-[1.25] font-semibold tracking-[-0.02em] text-on-surface mb-1.5 m-0">
      {title}
    </h1>

    {description && (
      <p className="type-body text-on-surface-variant mb-6 max-w-[340px] mx-auto m-0">
        {description}
      </p>
    )}
  </div>
);
