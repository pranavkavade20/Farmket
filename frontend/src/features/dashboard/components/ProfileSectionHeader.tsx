import React from 'react';
import { AppIcon, type AppIconName } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

export interface ProfileSectionHeaderProps {
  icon: AppIconName;
  title: string;
  description?: string;
  action?: React.ReactNode;
  tone?: 'primary' | 'danger' | 'neutral';
  className?: string;
}

const toneStyles: Record<NonNullable<ProfileSectionHeaderProps['tone']>, string> = {
  primary: 'bg-primary-container text-on-primary-container',
  danger: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container-high text-on-surface-variant',
};

/**
 * Shared header row for Meta-inspired account and profile settings sections.
 */
export const ProfileSectionHeader: React.FC<ProfileSectionHeaderProps> = ({
  icon,
  title,
  description,
  action,
  tone = 'primary',
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col min-[600px]:flex-row min-[600px]:items-center min-[600px]:justify-between gap-[var(--space-3)] pb-[var(--space-4)] border-b border-outline-variant',
        className
      )}
    >
      <div className="flex items-center gap-[var(--space-3)] min-w-0">
        <div
          aria-hidden="true"
          className={cn(
            'w-10 h-10 rounded-full flex items-center justify-center shrink-0',
            toneStyles[tone]
          )}
        >
          <AppIcon name={icon} size="md" />
        </div>
        <div className="min-w-0">
          <h2 className="type-title font-semibold tracking-[-0.01em] text-on-surface m-0 break-words">
            {title}
          </h2>
          {description && (
            <p className="type-body-small text-on-surface-variant m-0 mt-0.5 break-words">
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};
