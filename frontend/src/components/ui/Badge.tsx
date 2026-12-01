import React from 'react';
import { cn } from '@/lib/utils/cn';
import type { OrderStatus } from '@/types';
import { Icon } from './Icon';

export type BadgeVariant =
  | 'default'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'brand'
  | 'outline'
  | 'yellow'
  | 'orange'
  | 'tomato'
  | 'sky'
  | 'berry'
  | 'neutral'
  | 'pending'
  | 'in-progress'
  | 'submitted'
  | 'in-review'
  | 'failed'
  | 'expired';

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

const variantStyles: Record<BadgeVariant, string> = {
  pending: 'bg-warning-container text-warning border border-warning/20',
  warning: 'bg-warning-container text-warning border border-warning/20',
  orange: 'bg-warning-container text-warning border border-warning/20',

  'in-progress': 'bg-secondary-container text-on-secondary-container border border-outline-variant',
  info: 'bg-secondary-container text-on-secondary-container border border-outline-variant',
  sky: 'bg-secondary-container text-on-secondary-container border border-outline-variant',

  submitted: 'bg-primary-container text-on-primary-container border border-primary/20',
  berry: 'bg-primary-container text-on-primary-container border border-primary/20',

  'in-review': 'bg-warning-container text-warning border border-warning/20',
  yellow: 'bg-warning-container text-warning border border-warning/20',

  success: 'bg-success-container text-success border border-success/20',
  brand: 'bg-primary-container text-on-primary-container border border-primary/20',

  failed: 'bg-error-container text-error border border-error/20',
  danger: 'bg-error-container text-error border border-error/20',
  tomato: 'bg-error-container text-error border border-error/20',

  expired: 'bg-surface-variant text-on-surface-variant border border-outline-variant',
  default: 'bg-surface-variant text-on-surface-variant border border-outline-variant',
  neutral: 'bg-surface-variant text-on-surface-variant border border-outline-variant',

  outline: 'bg-transparent border border-outline text-on-surface-variant',
};

const sizeStyles: Record<NonNullable<BadgeProps['size']>, string> = {
  sm: 'min-h-6 px-[var(--space-2)] py-0.5 gap-[var(--space-1)]',
  md: 'min-h-7 px-[var(--space-3)] py-1 gap-1.5',
  lg: 'min-h-[var(--size-chip-h)] px-[var(--space-3)] py-1.5 gap-[var(--space-2)]',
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
      return <Icon name="warning" className={iconCls} />;
    case 'in-progress':
    case 'info':
    case 'sky':
    case 'in-review':
    case 'yellow':
    case 'expired':
      return <Icon name="info" className={iconCls} />;
    case 'submitted':
    case 'berry':
    case 'success':
      return <Icon name="check_circle" className={iconCls} />;
    case 'failed':
    case 'danger':
    case 'tomato':
      return <Icon name="error" className={iconCls} />;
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
  autoIcon = true,
  className,
}) => {
  if (dot && !children) {
    return (
      <span
        className="inline-block h-2 w-2 rounded-full bg-error shrink-0"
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

  const shapeClass = shape === 'pill' ? 'rounded-full' : 'rounded-[var(--radius-chip)]';

  return (
    <span
      style={{ font: size === 'lg' ? 'var(--type-label)' : 'var(--type-caption)', fontWeight: 500 }}
      className={cn(
        'inline-flex items-center shrink-0 transition-colors select-none whitespace-nowrap',
        shapeClass,
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
    >
      {dot && (
        <span
          className="h-2 w-2 rounded-full bg-current shrink-0"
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
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap leading-none">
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
  const normalized = status.toLowerCase().replace(/_/g, '-') as BadgeVariant;
  const labels: Record<string, string> = {
    pending: 'Pending',
    'in-progress': 'In progress',
    submitted: 'Submitted',
    'in-review': 'In review',
    success: 'Success',
    failed: 'Failed',
    expired: 'Expired',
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
  const map: Record<string, { label: string; variant: BadgeVariant }> = {
    pending: { label: 'Pending', variant: 'pending' },
    confirmed: { label: 'Submitted', variant: 'submitted' },
    processing: { label: 'In progress', variant: 'in-progress' },
    shipped: { label: 'In progress', variant: 'in-progress' },
    delivered: { label: 'Delivered', variant: 'success' },
    cancelled: { label: 'Cancelled', variant: 'failed' },
    failed: { label: 'Failed', variant: 'failed' },
    expired: { label: 'Expired', variant: 'expired' },
  };

  const current = map[status.toLowerCase()] || { label: status, variant: 'default' };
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
  const map: Record<string, { label: string; variant: BadgeVariant }> = {
    PLANTED: { label: 'Planted', variant: 'in-progress' },
    GROWING: { label: 'Growing', variant: 'success' },
    NEAR_HARVEST: { label: 'Near Harvest', variant: 'pending' },
    HARVESTED: { label: 'Harvested', variant: 'success' },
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
  if (!isOrganic) return null;
  return (
    <Badge
      variant="success"
      size={size}
      icon={<Icon name="eco" className="w-3.5 h-3.5" />}
      className={className}
    >
      <span>Organic</span>
    </Badge>
  );
};

export const RoleBadge: React.FC<{
  role: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ role, className, size = 'sm' }) => {
  const map: Record<string, { label: string; variant: BadgeVariant }> = {
    farmer: { label: 'Farmer', variant: 'brand' },
    buyer: { label: 'Buyer', variant: 'in-progress' },
    admin: { label: 'Admin', variant: 'failed' },
  };
  const current = map[role.toLowerCase()] || { label: role, variant: 'default' };
  return (
    <Badge variant={current.variant} size={size} shape="pill" className={className}>
      {current.label}
    </Badge>
  );
};
