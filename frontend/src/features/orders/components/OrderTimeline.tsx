import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Alert, AppIcon, Card, OrderStatusBadge } from '@/components/ui';
import type { Order } from '@/types';
import { useI18n } from '@/i18n/I18nContext';
import { getOrderStatusLabel } from '@/i18n/labels';
import { formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils/cn';
import { getFadeUpMotion } from '@/styles/motion';
import { getOrderStepIndex, getOrderSteps } from '../utils/orderHelpers';

export interface OrderTimelineProps {
  order: Order;
}

/**
 * Displays the responsive 4-stage fulfillment stepper alongside per-item audit history.
 */
export const OrderTimeline: React.FC<OrderTimelineProps> = ({ order }) => {
  const { t, locale } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const currentStepIndex = getOrderStepIndex(order.status);
  const steps = getOrderSteps(t);

  const historyEntries = order.items.flatMap((item) =>
    (item.status_history || []).map((entry) => ({
      ...entry,
      productName:
        item.product_name || t('orders.productFallbackId', { id: item.product }),
    }))
  );

  return (
    <div className="space-y-[var(--space-6)]">
      {order.status !== 'cancelled' ? (
        <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.04)}>
          <Card
            variant="default"
            className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)] print:border-none"
          >
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] mb-[var(--space-6)]">
              <h2 className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                {t('orders.timelineHeader', 'Fulfillment Pipeline & Milestones')}
              </h2>
              <OrderStatusBadge status={order.status} size="sm" />
            </div>

            {/* Compact Vertical Stepper (<600px) */}
            <div className="flex flex-col gap-[var(--space-4)] min-[600px]:hidden">
              {steps.map((stepItem, idx) => {
                const isCompleted = currentStepIndex >= idx;
                const isCurrent = currentStepIndex === idx;
                return (
                  <div key={stepItem.key} className="flex items-start gap-[var(--space-3)]">
                    <div className="flex flex-col items-center shrink-0">
                      <div
                        className={cn(
                          'h-9 w-9 rounded-full flex items-center justify-center type-label transition-colors',
                          isCompleted
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-variant text-on-surface-variant border border-outline-variant',
                          isCurrent && 'ring-4 ring-primary/20'
                        )}
                      >
                        {isCompleted ? <AppIcon name="check" size="md" /> : idx + 1}
                      </div>
                      {idx < steps.length - 1 && (
                        <div
                          className={cn(
                            'w-0.5 h-5 mt-1 rounded-full',
                            currentStepIndex > idx ? 'bg-primary' : 'bg-surface-variant'
                          )}
                        />
                      )}
                    </div>
                    <div className="pt-1 min-w-0">
                      <p
                        className={cn(
                          'type-label m-0',
                          isCurrent
                            ? 'text-primary'
                            : isCompleted
                            ? 'text-on-surface'
                            : 'text-on-surface-variant'
                        )}
                      >
                        {stepItem.label}
                      </p>
                      <p className="type-caption text-on-surface-variant mt-0.5 mb-0">
                        {stepItem.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Horizontal Stepper (>=600px) */}
            <div className="hidden min-[600px]:flex items-start justify-between px-[var(--space-2)]">
              {steps.map((stepItem, idx) => {
                const isCompleted = currentStepIndex >= idx;
                const isCurrent = currentStepIndex === idx;

                return (
                  <React.Fragment key={stepItem.key}>
                    <div className="flex flex-col items-center gap-[var(--space-2)] relative z-10 text-center min-w-0 max-w-[150px]">
                      <div
                        className={cn(
                          'h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full flex items-center justify-center type-label transition-colors',
                          isCompleted
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-variant text-on-surface-variant border border-outline-variant',
                          isCurrent && 'ring-4 ring-primary/20'
                        )}
                      >
                        {isCompleted ? <AppIcon name="check" size="md" /> : idx + 1}
                      </div>
                      <span
                        className={cn(
                          'type-label break-words leading-snug',
                          isCurrent
                            ? 'text-primary'
                            : isCompleted
                            ? 'text-on-surface'
                            : 'text-on-surface-variant'
                        )}
                      >
                        {stepItem.label}
                      </span>
                      <span className="type-caption text-on-surface-variant leading-tight">
                        {stepItem.desc}
                      </span>
                    </div>

                    {idx < steps.length - 1 && (
                      <div className="flex-1 h-1 mx-[var(--space-3)] mt-[18px] rounded-full bg-surface-variant overflow-hidden">
                        <motion.div
                          className="h-full bg-primary rounded-full"
                          initial={{ width: '0%' }}
                          animate={{ width: currentStepIndex > idx ? '100%' : '0%' }}
                          transition={
                            shouldReduceMotion ? { duration: 0 } : { duration: 0.35 }
                          }
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </Card>
        </motion.div>
      ) : (
        <Alert
          variant="danger"
          title={t('orders.cancelledAlertTitle', 'Order Cancelled')}
          icon={<AppIcon name="x-circle" size="sm" />}
        >
          {t(
            'orders.cancelledAlertDesc',
            'This order has been cancelled and will not be fulfilled.'
          )}
        </Alert>
      )}

      {historyEntries.length > 0 && (
        <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.16)} className="print:hidden">
          <Card variant="default" className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)]">
            <div className="flex items-center gap-[var(--space-2)] pb-[var(--space-4)] border-b border-outline-variant mb-[var(--space-4)]">
              <AppIcon name="clock" size="sm" className="text-primary" />
              <h3 className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                {t('orders.auditHistoryTitle', 'Fulfillment Journey & Audit History')}
              </h3>
            </div>

            <div className="space-y-[var(--space-2)]">
              {historyEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-2)] type-caption p-[var(--space-3)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant"
                >
                  <div className="flex items-start min-[600px]:items-center gap-[var(--space-2)] min-w-0">
                    <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5 min-[600px]:mt-0" />
                    <span className="text-on-surface-variant break-words">
                      {t('orders.auditEntry', {
                        product: entry.productName,
                        from: getOrderStatusLabel(t, entry.previous_status) || '—',
                        to: getOrderStatusLabel(t, entry.new_status),
                      })}
                      {entry.updated_by_name ? (
                        <> {t('orders.auditEntryBy', { name: entry.updated_by_name })}</>
                      ) : null}
                    </span>
                  </div>
                  <span className="text-on-surface-variant font-medium shrink-0 tabular-nums">
                    {formatDate(
                      entry.timestamp,
                      {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      },
                      locale
                    )}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
};
