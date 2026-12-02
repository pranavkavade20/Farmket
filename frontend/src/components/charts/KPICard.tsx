import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';
import { Icon } from '@/components/ui';
import { getFadeUpMotion } from '@/styles/motion';

export interface KPICardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: number;
  deltaLabel?: string;
  description?: string;
  variant?: 'brand' | 'info' | 'warning' | 'purple' | 'emerald';
  delay?: number;
  onClick?: () => void;
  className?: string;
}

const variantStyles: Record<NonNullable<KPICardProps['variant']>, string> = {
  brand: 'bg-primary-container border-primary/20 text-on-primary-container',
  info: 'bg-info-container border-info/20 text-on-info-container',
  warning: 'bg-warning-container border-warning/20 text-warning',
  purple: 'bg-surface-container border-outline-variant text-primary',
  emerald: 'bg-success-container border-success/20 text-success',
};

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  icon,
  trend,
  deltaLabel,
  description,
  variant = 'brand',
  delay = 0,
  onClick,
  className,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const isPositive = trend !== undefined && trend >= 0;
  const motionProps = getFadeUpMotion(prefersReducedMotion, delay);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <motion.div
      {...motionProps}
      onClick={onClick}
      onKeyDown={onClick ? handleKeyDown : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={cn(
        'rounded-[var(--radius-card)] border border-outline-variant bg-surface p-[var(--space-4)] transition-standard group flex flex-col justify-between min-w-0',
        onClick
          ? 'state focus-ring cursor-pointer hover:border-primary'
          : 'hover:border-outline',
        className
      )}
    >
      <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-3)]">
        <span className="type-overline text-on-surface-variant truncate">
          {title}
        </span>
        <div
          aria-hidden="true"
          className={cn(
            'h-9 w-9 rounded-[var(--radius-chip)] border flex items-center justify-center shrink-0 transition-transform duration-[var(--motion-fast)] group-hover:scale-105',
            variantStyles[variant]
          )}
        >
          {icon}
        </div>
      </div>

      <div className="flex items-baseline gap-[var(--space-2)] mb-[var(--space-2)] min-w-0">
        <h3 className="type-title font-medium text-on-surface tabular-nums truncate m-0">
          {value}
        </h3>
      </div>

      {(trend !== undefined || deltaLabel || description) && (
        <div className="flex items-center gap-1.5 type-caption font-medium flex-wrap pt-[var(--space-2)] border-t border-outline-variant">
          {trend !== undefined && (
            <span
              className={cn(
                'inline-flex items-center gap-1 font-medium tabular-nums',
                isPositive ? 'text-success' : 'text-error'
              )}
            >
              <Icon name={isPositive ? 'trending_up' : 'trending_down'} size="sm" />
              {trend > 0 ? `+${trend}%` : `${trend}%`}
            </span>
          )}
          {deltaLabel && (
            <span className="text-success font-medium inline-flex items-center gap-1 tabular-nums">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success shrink-0" />
              {deltaLabel}
            </span>
          )}
          {description && (
            <span className="text-on-surface-variant">{description}</span>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default KPICard;
