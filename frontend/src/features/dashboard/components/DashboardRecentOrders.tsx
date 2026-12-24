import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AppIcon,
  Card,
  EmptyState,
  ErrorState,
  OrderStatusBadge,
  Skeleton,
  type AppIconName,
} from '@/components/ui';
import type { Order } from '@/types';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyINR, formatDate, parseNumericValue } from '@/lib/utils/format';
import { getFadeUpMotion } from '@/styles/motion';
import { cn } from '@/lib/utils/cn';

export interface DashboardRecentOrdersProps {
  orders: Order[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  viewAllTo: string;
  getOrderHref: (orderId: number) => string;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: {
    label: string;
    to: string;
    icon?: AppIconName;
  };
  delay?: number;
  className?: string;
}

export const DashboardRecentOrders: React.FC<DashboardRecentOrdersProps> = ({
  orders,
  isLoading,
  error,
  onRetry,
  viewAllTo,
  getOrderHref,
  emptyTitle,
  emptyDescription,
  emptyAction,
  delay = 0.1,
  className,
}) => {
  const { t, locale } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      {...getFadeUpMotion(shouldReduceMotion, delay)}
      className={cn('flex flex-col gap-[var(--space-3)] min-w-0', className)}
    >
      <div className="flex items-center justify-between gap-[var(--space-2)]">
        <h2 className="type-subtitle text-on-surface m-0">{t('dashboard.recentOrders')}</h2>
        <Link
          to={viewAllTo}
          className="relative inline-flex items-center min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] type-label text-primary state focus-ring touch-target whitespace-nowrap"
        >
          {t('dashboard.viewAll')}
        </Link>
      </div>

      <Card variant="default" className="overflow-hidden flex flex-col">
        {isLoading ? (
          <div
            className="divide-y divide-outline-variant"
            aria-busy="true"
            aria-label={t('dashboard.loadingRecentOrdersAria')}
          >
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-[var(--space-4)] px-[var(--space-4)] min-[600px]:px-[var(--space-5)] py-[var(--space-4)] min-h-[var(--size-list-row-tall)]"
              >
                <div className="flex items-center gap-[var(--space-3)] flex-1 min-w-0">
                  <Skeleton
                    rounded="sm"
                    className="h-[var(--size-avatar)] w-[var(--size-avatar)] shrink-0"
                  />
                  <div className="space-y-[var(--space-2)] flex-1 min-w-0">
                    <Skeleton rounded="sm" className="h-4 w-32" />
                    <Skeleton rounded="sm" className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton rounded="chip" className="h-6 w-20 shrink-0" />
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState
            size="sm"
            tone="error"
            className="border-0 rounded-none"
            title={t('dashboard.recentOrdersErrorTitle')}
            description={error}
            retryLabel={t('common.tryAgain')}
            onRetry={onRetry}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            size="sm"
            className="border-0 rounded-none"
            icon={<AppIcon name="bag" size="xl" />}
            title={emptyTitle}
            description={emptyDescription}
            action={
              emptyAction ? (
                <Link
                  to={emptyAction.to}
                  className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-secondary-container text-on-secondary-container type-label state focus-ring touch-target"
                >
                  {emptyAction.icon && <AppIcon name={emptyAction.icon} size="sm" />}
                  <span>{emptyAction.label}</span>
                  {!emptyAction.icon && <AppIcon name="arrow-right" size="sm" />}
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-outline-variant">
            {orders.map((order) => (
              <Link
                to={getOrderHref(order.id)}
                key={order.id}
                className="relative flex items-center justify-between gap-[var(--space-3)] px-[var(--space-4)] min-[600px]:px-[var(--space-5)] py-[var(--space-3)] min-h-[var(--size-list-row-tall)] state focus-ring min-w-0"
              >
                <div className="flex items-center gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)] min-w-0 flex-1">
                  <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-surface-container border border-outline-variant flex items-center justify-center text-on-surface-variant shrink-0">
                    <AppIcon name="bag" size="md" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-subtitle text-on-surface truncate m-0 tabular-nums">
                      {order.order_number ?? `ORD-${String(order.id).padStart(4, '0')}`}
                    </p>
                    <p className="type-caption text-on-surface-variant mt-0.5 m-0 tabular-nums">
                      {formatDate(order.created_at, undefined, locale)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)] shrink-0">
                  <div className="hidden min-[600px]:block">
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <span className="type-label tabular-nums text-on-surface text-right">
                    {formatCurrencyINR(parseNumericValue(order.total_amount), { locale })}
                  </span>
                  <AppIcon
                    name="chevron-right"
                    size="sm"
                    className="text-on-surface-variant shrink-0"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </motion.div>
  );
};

export default DashboardRecentOrders;
