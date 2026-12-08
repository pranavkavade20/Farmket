import React from 'react';
import { Alert, AppIcon, Button, Card } from '@/components/ui';
import { formatCurrencyINR } from '@/lib/utils';
import {
  PAYMENT_OPTIONS,
  type CartSummary,
  type PaymentMethod,
} from '../schemas/cartSchemas';

export interface OrderReviewConfirmProps {
  summary: CartSummary;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  notes: string;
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
  submitError,
  hasOutOfStockItem,
  isSubmitting,
  isAddressReady,
  checkoutFormId,
  onDismissError,
  onBackToBasket,
}) => {
  const selectedPayment =
    PAYMENT_OPTIONS.find((option) => option.id === paymentMethod) ?? PAYMENT_OPTIONS[0];
  const trimmedAddress = deliveryAddress.trim();
  const trimmedNotes = notes.trim();
  const formattedTotal = formatCurrencyINR(summary.totalAmount);

  return (
    <Card
      variant="elevated"
      className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-4)] min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] pb-[var(--space-3)] border-b border-outline-variant">
        <div>
          <h2 className="type-title text-on-surface m-0">Final Order Review</h2>
          <p className="type-caption text-on-surface-variant m-0 mt-0.5">
            Verify delivery details and settlement preference before submitting your order.
          </p>
        </div>
        <span className="type-title text-primary tabular-nums">{formattedTotal}</span>
      </div>

      {hasOutOfStockItem && (
        <Alert variant="warning" title="Unavailable items in basket">
          One or more items in your basket are currently out of stock. Return to your basket to remove unavailable items before placing the order.
        </Alert>
      )}

      {submitError && (
        <Alert variant="danger" onClose={onDismissError}>
          {submitError}
        </Alert>
      )}

      <dl className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)] m-0">
        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-3)]">
          <dt className="type-caption text-on-surface-variant">Delivery Destination</dt>
          <dd className="type-body text-on-surface m-0 mt-1 break-words">
            {trimmedAddress || 'Enter your delivery address above to continue.'}
          </dd>
        </div>

        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-3)]">
          <dt className="type-caption text-on-surface-variant">Settlement Preference</dt>
          <dd className="type-body text-on-surface m-0 mt-1 font-medium">
            {selectedPayment.label}
          </dd>
          <dd className="type-caption text-on-surface-variant m-0 mt-0.5">
            {summary.itemCount} {summary.itemCount === 1 ? 'line item' : 'line items'} ·{' '}
            {summary.totalUnits} total units
          </dd>
        </div>
      </dl>

      {trimmedNotes && (
        <div className="rounded-[var(--radius-card)] border border-outline-variant bg-surface-container p-[var(--space-3)]">
          <div className="type-caption text-on-surface-variant">Delivery Notes</div>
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
          Back to Basket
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
          Confirm &amp; Place Order · {formattedTotal}
        </Button>
      </div>
    </Card>
  );
};
