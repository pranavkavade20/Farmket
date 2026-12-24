import React from 'react';
import { cn } from '@/lib/utils/cn';
import type { OrderStatus } from '@/types';
import { AppIcon } from '@/components/icons';
import { useI18n } from '@/i18n/I18nContext';
import { getCropStageLabel, getOrderStatusLabel, getRoleLabel } from '@/i18n/labels';

export type BadgeVariant =
  | 'default'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'brand'
  | 'outline'
  | 'neutral'
  | 'pending'
  | 'in-progress'
  | 'submitted'
  | 'in-review'
  | 'failed'
  | 'expired'
  | /** @deprecated Use 'warning' */ 'yellow'
  | /** @deprecated Use 'warning' */ 'orange'
  | /** @deprecated Use 'danger' */ 'tomato'
  | /** @deprecated Use 'info' */ 'sky'
  | /** @deprecated Use 'brand' */ 'berry';

export interface BadgeProps {
  children?: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'pill';
  dot?: boolean;
  icon?: React.ReactNode | false | null;
  autoIcon?: boolean;
  className?: string;
}

const tintedBorder = 'border border-[color-mix(in_srgb,currentColor_10%,transparent)]';

const variantStyles: Record<BadgeVariant, string> = {
  pending: cn('bg-warning-container text-on-warning-container', tintedBorder),
  warning: cn('bg-warning-container text-on-warning-container', tintedBorder),
  orange: cn('bg-warning-container text-on-warning-container', tintedBorder),
  'in-review': cn('bg-warning-container text-on-warning-container', tintedBorder),
  yellow: cn('bg-warning-container text-on-warning-container', tintedBorder),

  'in-progress': cn('bg-info-container text-on-info-container', tintedBorder),
  info: cn('bg-info-container text-on-info-container', tintedBorder),
  sky: cn('bg-info-container text-on-info-container', tintedBorder),

  submitted: cn('bg-primary-container text-on-primary-container', tintedBorder),
  brand: cn('bg-primary-container text-on-primary-container', tintedBorder),
  berry: cn('bg-primary-container text-on-primary-container', tintedBorder),

  success: cn('bg-success-container text-on-success-container', tintedBorder),

  failed: cn('bg-error-container text-on-error-container', tintedBorder),
  danger: cn('bg-error-container text-on-error-container', tintedBorder),
  tomato: cn('bg-error-container text-on-error-container', tintedBorder),

  expired: cn('bg-surface-container text-on-surface-variant', 'border border-outline-variant'),
  default: cn('bg-surface-container text-on-surface-variant', 'border border-outline-variant'),
  neutral: cn('bg-surface-container text-on-surface-variant', 'border border-outline-variant'),

  outline: 'bg-transparent border border-outline-variant text-on-surface-variant',
};

const sizeStyles: Record<NonNullable<BadgeProps['size']>, string> = {
  sm: 'min-h-6 px-[var(--space-2)] py-0.5 gap-[var(--space-1)]',
  md: 'min-h-7 px-[var(--space-3)] py-1 gap-1.5',
  lg: 'min-h-[var(--size-chip-h)] px-[var(--space-3)] py-1 gap-[var(--space-2)]',
};

const iconSizes: Record<NonNullable<BadgeProps['size']>, string> = {
  sm: 'w-3.5 h-3.5 shrink-0',
  md: 'w-4 h-4 shrink-0',
  lg: 'w-[var(--size-icon-sm)] h-[var(--size-icon-sm)] shrink-0',
};

const getCanonicalIcon = (variant: BadgeVariant, size: 'sm' | 'md' | 'lg') => {
  const iconCls = iconSizes[size];
  switch (variant) {
    case 'pending':
    case 'warning':
    case 'orange':
      return <AppIcon name="warning" size="xs" className={iconCls} />;
    case 'in-progress':
    case 'info':
    case 'sky':
    case 'in-review':
    case 'yellow':
    case 'expired':
      return <AppIcon name="info" size="xs" className={iconCls} />;
    case 'submitted':
    case 'berry':
    case 'success':
      return <AppIcon name="check-circle" size="xs" className={iconCls} />;
    case 'failed':
    case 'danger':
    case 'tomato':
      return <AppIcon name="alert-circle" size="xs" className={iconCls} />;
    default:
      return null;
  }
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
  shape = 'rounded',
  dot = false,
  icon,
  autoIcon = false,
  className,
}) => {
  if (dot && !children) {
    return (
      <span
        className="inline-block h-2.5 w-2.5 rounded-full bg-error shadow-[0_0_0_2px_var(--color-surface)] shrink-0"
        aria-hidden="true"
      />
    );
  }

  let resolvedIcon: React.ReactNode = null;
  if (icon !== undefined) {
    resolvedIcon = icon || null;
  } else if (!dot && autoIcon) {
    resolvedIcon = getCanonicalIcon(variant, size);
  }

  const shapeClass = shape === 'pill' ? 'rounded-full' : 'rounded-lg';

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center shrink-0 select-none whitespace-nowrap font-semibold tracking-[-0.005em] transition-standard',
        size === 'lg' ? 'type-label' : 'type-label-medium',
        shapeClass,
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
    >
      {dot && (
        <span
          className={cn(
            'rounded-full bg-current shrink-0',
            size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2'
          )}
          aria-hidden="true"
        />
      )}
      {resolvedIcon && (
        <span
          className="shrink-0 inline-flex items-center justify-center [&_svg]:w-3.5 [&_svg]:h-3.5"
          aria-hidden="true"
        >
          {resolvedIcon}
        </span>
      )}
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {children}
      </span>
    </span>
  );
};

export type StatusBadgeType =
  | 'pending'
  | 'in-progress'
  | 'submitted'
  | 'in-review'
  | 'success'
  | 'failed'
  | 'expired';

export interface StatusBadgeProps {
  status: StatusBadgeType | string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'pill';
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  size = 'md',
  shape = 'rounded',
  className,
}) => {
  const { t } = useI18n();
  const normalized = status.toLowerCase().replace(/_/g, '-') as BadgeVariant;
  const labels: Record<string, string> = {
    pending: t('orders.pending', 'Pending'),
    'in-progress': t('badges.inProgress', 'In progress'),
    submitted: t('badges.submitted', 'Submitted'),
    'in-review': t('badges.inReview', 'In review'),
    success: t('badges.success', 'Success'),
    failed: t('payments.failed', 'Failed'),
    expired: t('badges.expired', 'Expired'),
  };

  const displayLabel = label || labels[normalized] || status;
  const variant: BadgeVariant =
    normalized in variantStyles ? normalized : 'default';

  return (
    <Badge variant={variant} size={size} shape={shape} className={className}>
      {displayLabel}
    </Badge>
  );
};

export const OrderStatusBadge: React.FC<{
  status: OrderStatus | string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ status, className, size = 'sm' }) => {
  const { t } = useI18n();
  const normalized = status.toLowerCase();
  const map: Record<string, { label: string; variant: BadgeVariant }> = {
    pending: { label: getOrderStatusLabel(t, 'pending'), variant: 'pending' },
    confirmed: { label: getOrderStatusLabel(t, 'confirmed'), variant: 'submitted' },
    processing: { label: t('badges.inProgress', 'In progress'), variant: 'in-progress' },
    shipped: { label: getOrderStatusLabel(t, 'shipped'), variant: 'in-progress' },
    delivered: { label: getOrderStatusLabel(t, 'delivered'), variant: 'success' },
    cancelled: { label: getOrderStatusLabel(t, 'cancelled'), variant: 'failed' },
    failed: { label: t('payments.failed', 'Failed'), variant: 'failed' },
    expired: { label: t('badges.expired', 'Expired'), variant: 'expired' },
  };

  const current = map[normalized] || { label: status, variant: 'default' };
  return (
    <Badge variant={current.variant} size={size} className={className}>
      {current.label}
    </Badge>
  );
};

export type CropStage = 'PLANTED' | 'GROWING' | 'NEAR_HARVEST' | 'HARVESTED';

export const CropStageBadge: React.FC<{
  stage: CropStage | string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ stage, className, size = 'sm' }) => {
  const { t } = useI18n();
  const map: Record<string, { label: string; variant: BadgeVariant }> = {
    PLANTED: { label: getCropStageLabel(t, 'PLANTED'), variant: 'in-progress' },
    GROWING: { label: getCropStageLabel(t, 'GROWING'), variant: 'success' },
    NEAR_HARVEST: { label: getCropStageLabel(t, 'NEAR_HARVEST'), variant: 'pending' },
    HARVESTED: { label: getCropStageLabel(t, 'HARVESTED'), variant: 'success' },
  };

  const current = map[stage] || { label: stage, variant: 'default' };
  return (
    <Badge variant={current.variant} size={size} className={className}>
      {current.label}
    </Badge>
  );
};

export const QualityBadge: React.FC<{
  isOrganic?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ isOrganic = true, className, size = 'sm' }) => {
  const { t } = useI18n();
  if (!isOrganic) return null;
  return (
    <Badge
      variant="success"
      size={size}
      icon={<AppIcon name="leaf" size="xs" />}
      className={className}
    >
      <span>{t('marketplace.organic', 'Organic')}</span>
    </Badge>
  );
};

export const RoleBadge: React.FC<{
  role: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ role, className, size = 'sm' }) => {
  const { t } = useI18n();
  const map: Record<string, { label: string; variant: BadgeVariant }> = {
    farmer: { label: getRoleLabel(t, 'farmer'), variant: 'brand' },
    buyer: { label: getRoleLabel(t, 'buyer'), variant: 'in-progress' },
    admin: { label: getRoleLabel(t, 'admin'), variant: 'failed' },
  };
  const current = map[role.toLowerCase()] || { label: role, variant: 'default' };
  return (
    <Badge variant={current.variant} size={size} shape="pill" className={className}>
      {current.label}
    </Badge>
  );
};