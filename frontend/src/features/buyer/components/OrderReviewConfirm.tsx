import React from 'react';
import { Alert, AppIcon, Button, Card } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyINR } from '@/lib/utils';
import {
  PAYMENT_OPTIONS,
  type CartSummary,
  type PaymentMethod,
} from '../schemas/cartSchemas';
import {
  formatSlotWindow,
  type DeliverySlot,
} from '@/features/orders/services/deliverySlotService';
import { formatDate } from '@/lib/utils';

export interface OrderReviewConfirmProps {
  summary: CartSummary;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  notes: string;
  selectedSlot?: DeliverySlot | null;
  submitError: string | null;
  hasOutOfStockItem: boolean;
  isSubmitting: boolean;
  isAddressReady: boolean;
  checkoutFormId: string;
  onDismissError: () => void;
  onBackToBasket: () => void;
}

/**
 * Concise Step 2 pre-submit review panel summarizing destination, settlement preference,
 * fulfillment notes, and server validation feedback before creating the order.
 */
export const OrderReviewConfirm: React.FC<OrderReviewConfirmProps> = ({
  summary,
  deliveryAddress,
  paymentMethod,
  notes,
  selectedSlot,
  submitError,
  hasOutOfStockItem,
  isSubmitting,
  isAddressReady,
  checkoutFormId,
  onDismissError,
  onBackToBasket,
}) => {
  const { t, locale } = useI18n();
  const selectedPayment =
    PAYMENT_OPTIONS.find((option) => option.id === paymentMethod) ?? PAYMENT_OPTIONS[0];
  const trimmedAddress = deliveryAddress.trim();
  const trimmedNotes = notes.trim();
  const formattedTotal = formatCurrencyINR(summary.totalAmount, { locale });
  const lineItemLabel = summary.itemCount === 1 ? t('checkout.lineItem_one') : t('checkout.lineItem_other');

  return (
    <Card
      variant="elevated"
      className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-4)] min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] pb-[var(--space-3)] border-b border-outline-variant">
        <div>
          <h2 className="type-title text-on-surface m-0">{t('checkout.finalReviewTitle')}</h2>
          <p className="type-caption text-on-surface-variant m-0 mt-0.5">
            {t('checkout.finalReviewSubtitle')}
          </p>
        </div>
        <span className="type-title text-primary tabular-nums">{formattedTotal}</span>
      </div>

      {hasOutOfStockItem && (
        <Alert variant="warning" title={t('checkout.unavailableInBasketTitle')}>
          {t('checkout.unavailableInBasketBody')}
        </Alert>
      )}

      {submitError && (
        <Alert variant="danger" onClose={onDismissError}>
          {submitError}
        </Alert>
      )}

      <dl className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)] m-0">
        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-3)]">
          <dt className="type-caption text-on-surface-variant">{t('checkout.deliveryDestination')}</dt>
          <dd className="type-body text-on-surface m-0 mt-1 break-words">
            {trimmedAddress || t('checkout.enterAddressPrompt')}
          </dd>
        </div>

        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-3)]">
          <dt className="type-caption text-on-surface-variant">{t('cart.settlementPreference')}</dt>
          <dd className="type-body text-on-surface m-0 mt-1 font-medium">
            {t(selectedPayment.labelKey, selectedPayment.label)}
          </dd>
          <dd className="type-caption text-on-surface-variant m-0 mt-0.5">
            {t('checkout.lineItemsMeta', { count: summary.itemCount, label: lineItemLabel, units: summary.totalUnits })}
          </dd>
        </div>
      </dl>

      {selectedSlot && (
        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-3)]">
          <div className="type-caption text-on-surface-variant">{t('deliverySlots.summaryLabel')}</div>
          <p className="type-body text-on-surface m-0 mt-1 font-medium tabular-nums">
            {formatDate(
              `${selectedSlot.slot_date}T12:00:00+05:30`,
              { weekday: 'short', day: 'numeric', month: 'short' },
              locale
            )}{' '}
            · {selectedSlot.window_code === 'custom' && selectedSlot.label
              ? selectedSlot.label
              : t(`deliverySlots.windows.${selectedSlot.window_code}`, selectedSlot.label || selectedSlot.window_code)}{' '}
            ({formatSlotWindow(selectedSlot.start_time, selectedSlot.end_time)} {t('deliverySlots.istLabel')})
          </p>
        </div>
      )}

      {trimmedNotes && (
        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-3)]">
          <div className="type-caption text-on-surface-variant">{t('checkout.deliveryNotesTitle')}</div>
          <p className="type-body text-on-surface m-0 mt-1 break-words">{trimmedNotes}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] pt-[var(--space-3)] border-t border-outline-variant">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBackToBasket}
          disabled={isSubmitting}
          leftIcon={<AppIcon name="arrow-left" size="sm" />}
        >
          {t('checkout.backToBasket')}
        </Button>

        <Button
          type="submit"
          form={checkoutFormId}
          variant="primary"
          size="md"
          isLoading={isSubmitting}
          disabled={isSubmitting || !isAddressReady || hasOutOfStockItem}
          leftIcon={<AppIcon name="check-circle" size="sm" />}
        >
          {t('checkout.confirmPlaceOrder', { total: formattedTotal })}
        </Button>
      </div>
    </Card>
  );
};
