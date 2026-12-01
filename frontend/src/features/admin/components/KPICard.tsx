import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils/cn';
import { Icon } from '@/components/ui';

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
}

const variantStyles: Record<NonNullable<KPICardProps['variant']>, string> = {
  brand: 'bg-primary-container border-primary/20 text-on-primary-container',
  info: 'bg-secondary-container border-outline-variant text-on-secondary-container',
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
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isPositive = trend !== undefined && trend >= 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, delay }}
      onClick={onClick}
      onKeyDown={onClick ? handleKeyDown : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={cn(
        'rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 transition-colors duration-[var(--motion-fast)] group flex flex-col justify-between min-w-0',
        onClick
          ? 'state focus-ring cursor-pointer hover:border-primary'
          : 'hover:border-outline'
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant truncate">
          {title}
        </span>
        <div
          className={cn(
            'h-9 w-9 rounded-[var(--radius-chip)] border flex items-center justify-center shrink-0 transition-transform duration-[var(--motion-fast)] group-hover:scale-105',
            variantStyles[variant]
          )}
        >
          {icon}
        </div>
      </div>

      <div className="flex items-baseline gap-2 mb-2 min-w-0">
        <h3 className="[font:var(--type-title)] font-medium text-on-surface tabular-nums truncate">
          {value}
        </h3>
      </div>

      {(trend !== undefined || deltaLabel || description) && (
        <div className="flex items-center gap-1.5 [font:var(--type-caption)] font-medium flex-wrap pt-2 border-t border-outline-variant">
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
