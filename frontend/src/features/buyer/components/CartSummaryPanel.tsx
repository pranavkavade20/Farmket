import React from 'react';
import { AppIcon, Badge, Button, Card } from '@/components/ui';
import type { CartItemDetail } from '@/features/orders/services/orderService';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyINR } from '@/lib/utils';
import {
  PAYMENT_OPTIONS,
  TRUST_BADGES,
  type CartSummary,
  type PaymentMethod,
} from '../schemas/cartSchemas';

export interface CartSummaryPanelProps {
  items: CartItemDetail[];
  summary: CartSummary;
  step: 'cart' | 'checkout';
  paymentMethod: PaymentMethod;
  isAddressReady: boolean;
  isPlacing: boolean;
  hasOutOfStockItem: boolean;
  checkoutFormId: string;
  onProceedToCheckout: () => void;
}

/**
 * Sticky desktop order summary and responsive mobile bottom CTA bar positioned cleanly above
 * the Dashboard BottomNav (<600px) and beside NavRail (600-839px).
 */
export const CartSummaryPanel: React.FC<CartSummaryPanelProps> = ({
  items,
  summary,
  step,
  paymentMethod,
  isAddressReady,
  isPlacing,
  hasOutOfStockItem,
  checkoutFormId,
  onProceedToCheckout,
}) => {
  const { t, plural, locale } = useI18n();
  const selectedPayment =
    PAYMENT_OPTIONS.find((option) => option.id === paymentMethod) ?? PAYMENT_OPTIONS[0];
  const formattedTotal = formatCurrencyINR(summary.totalAmount, { locale });

  return (
    <>
      <aside className="min-[840px]:sticky min-[840px]:top-[var(--space-4)] min-w-0">
        <Card
          variant="subtle"
          className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
        >
          <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-4)]">
            <h2 className="type-title text-on-surface m-0">{t('cart.orderBreakdown')}</h2>
            {step === 'checkout' && (
              <Badge variant="brand" size="sm" autoIcon={false}>
                {t('cart.finalReviewBadge')}
              </Badge>
            )}
          </div>

          <div className="space-y-[var(--space-2)] pb-[var(--space-4)] border-b border-outline-variant type-caption">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-center gap-[var(--space-2)]"
              >
                <span className="truncate flex-1 text-on-surface-variant">
                  {item.product_details.name}{' '}
                  <strong className="font-medium text-on-surface tabular-nums">
                    ×{item.quantity}
                  </strong>
                </span>
                <span className="font-medium text-on-surface tabular-nums shrink-0">
                  {formatCurrencyINR(item.subtotal, { locale })}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-[var(--space-2)] py-[var(--space-4)] border-b border-outline-variant type-caption">
            <div className="flex justify-between items-center text-on-surface-variant">
              <span>{t('cart.produceSubtotal', { units: summary.totalUnits })}</span>
              <span className="font-medium text-on-surface tabular-nums">
                {formattedTotal}
              </span>
            </div>

            {summary.isMixedBasket && (
              <div className="flex justify-between items-center text-on-surface-variant">
                <span>{t('cart.fulfillmentSplit')}</span>
                <span className="font-medium text-on-surface tabular-nums">
                  {t('cart.fulfillmentSplitVal', { ready: summary.regularCount, prebook: summary.prebookingCount })}
                </span>
              </div>
            )}

            <div className="flex justify-between items-center text-on-surface-variant">
              <span className="flex items-center gap-1.5">
                <span>{t('cart.deliveryArrangement')}</span>
                <AppIcon
                  name="truck"
                  size="xs"
                  className="text-primary shrink-0"
                />
              </span>
              <span className="font-medium text-on-surface">{t('cart.directWithProducer')}</span>
            </div>

            {step === 'checkout' && (
              <div className="flex justify-between items-center text-on-surface-variant pt-1">
                <span>{t('cart.settlementPreference')}</span>
                <span className="font-medium text-on-surface">
                  {t(selectedPayment.labelKey, selectedPayment.shortLabel)}
                </span>
              </div>
            )}
          </div>

          <div className="py-[var(--space-4)] flex justify-between items-baseline gap-[var(--space-2)]">
            <div>
              <p className="type-caption uppercase tracking-wider font-medium text-on-surface-variant m-0">
                {t('cart.orderTotal')}
              </p>
              <p className="type-caption text-on-surface-variant m-0">
                {t('cart.basedOnListedPrices')}
              </p>
            </div>
            <span className="type-display text-primary tabular-nums">{formattedTotal}</span>
          </div>

          <div className="pt-[var(--space-1)]">
            {step === 'cart' ? (
              <Button
                id="proceed-to-checkout-btn"
                type="button"
                fullWidth
                variant="primary"
                size="lg"
                disabled={hasOutOfStockItem}
                onClick={onProceedToCheckout}
                rightIcon={<AppIcon name="chevron-right" size="sm" />}
              >
                {t('cart.proceedToCheckout')}
              </Button>
            ) : (
              <Button
                id="place-order-btn"
                type="submit"
                form={checkoutFormId}
                fullWidth
                variant="primary"
                size="lg"
                isLoading={isPlacing}
                disabled={isPlacing || !isAddressReady || hasOutOfStockItem}
                leftIcon={<AppIcon name="lock" size="sm" />}
              >
                {t('cart.placeFarmOrder', { total: formattedTotal })}
              </Button>
            )}
          </div>

          <div className="mt-[var(--space-5)] pt-[var(--space-5)] border-t border-outline-variant grid grid-cols-3 gap-[var(--space-2)] text-center text-on-surface-variant">
            {TRUST_BADGES.map((badge) => (
              <div key={badge.top} className="flex flex-col items-center gap-[var(--space-1)]">
                <div className="w-9 h-9 rounded-[var(--radius-sm)] bg-surface border border-outline-variant text-primary flex items-center justify-center">
                  <AppIcon name={badge.icon} size="sm" />
                </div>
                <span className="type-caption font-medium leading-tight">
                  {t(badge.topKey, badge.top)}
                  <br />
                  {t(badge.bottomKey, badge.bottom)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </aside>

      {/* Mobile & Tablet Bottom Bar — clears Dashboard BottomNav (<600px) and NavRail (600-839px) */}
      <div className="fixed right-0 left-0 bottom-[calc(var(--size-navbar-h)+env(safe-area-inset-bottom))] min-[600px]:left-[var(--size-rail-w)] min-[600px]:bottom-0 min-[840px]:hidden z-30 border-t border-outline-variant bg-surface-container/95 backdrop-blur-md px-[var(--space-4)] py-[var(--space-3)] shadow-e2">
        <div className="flex items-center justify-between gap-[var(--space-3)] max-w-[var(--size-content-max)] mx-auto">
          <div className="min-w-0">
            <p className="type-caption text-on-surface-variant m-0">
              {plural('common.itemCount', summary.itemCount)}
            </p>
            <p className="type-title text-primary tabular-nums m-0 truncate">
              {formattedTotal}
            </p>
          </div>

          {step === 'cart' ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={hasOutOfStockItem}
              onClick={onProceedToCheckout}
              rightIcon={<AppIcon name="chevron-right" size="sm" />}
              className="shrink-0"
            >
              {t('cart.stepCheckout')}
            </Button>
          ) : (
            <Button
              type="submit"
              form={checkoutFormId}
              variant="primary"
              size="md"
              isLoading={isPlacing}
              disabled={isPlacing || !isAddressReady || hasOutOfStockItem}
              leftIcon={<AppIcon name="lock" size="sm" />}
              className="shrink-0"
            >
              {t('cart.placeOrder')}
            </Button>
          )}
        </div>
      </div>
    </>
  );
};
