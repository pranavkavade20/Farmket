import React, { useState } from 'react';
import { Alert, AppIcon, Button, Input, Modal } from '@/components/ui';
import type { Product } from '@/types';
import { useCart } from '@/features/buyer';
import { orderService } from '@/features/orders/services/orderService';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { extractApiErrorMessage } from '@/lib/utils';
import { formatCurrencyINR, formatDate, parseNumericValue } from '@/lib/utils/format';
import { toast } from 'sonner';

export interface CartPrebookModalProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
}

export const CartPrebookModal: React.FC<CartPrebookModalProps> = ({
  product,
  isOpen,
  onClose,
}) => {
  const { t, locale } = useI18n();
  const displayUnit = getUnitLabel(t, product.unit);
  const { refreshCart } = useCart();
  const [quantity, setQuantity] = useState<number>(product.minimum_order || 1);
  const [loading, setLoading] = useState(false);

  const minOrder = product.minimum_order || 1;
  const maxAvailable = product.available_quantity || 0;

  const unitPrice = parseNumericValue(product.price);
  const estimatedCost =
    unitPrice > 0 && quantity > 0
      ? formatCurrencyINR(quantity * unitPrice, { locale })
      : null;

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity > maxAvailable) {
      toast.error(t('product.prebookOnlyAvailable', { max: maxAvailable, unit: displayUnit }));
      return;
    }
    if (quantity < minOrder) {
      toast.error(t('product.prebookMinError', { min: minOrder, unit: displayUnit }));
      return;
    }

    try {
      setLoading(true);
      await orderService.addToCart(product.id, quantity, true);
      await refreshCart();
      toast.success(t('product.prebookAddedToast', { name: product.name }));
      onClose();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, t('product.prebookFailToast')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('product.prebookModalTitle', { name: product.name })}
      description={t('product.prebookModalDesc')}
      size="sm"
    >
      <form onSubmit={handleReserve} className="space-y-[var(--space-4)]">
        <Alert variant="info" icon={<AppIcon name="leaf" size="sm" />}>
          <div className="space-y-[var(--space-1)]">
            <p className="type-overline text-on-secondary-container m-0">
              {t('product.harvestDetails')}
            </p>
            <p className="type-caption text-on-secondary-container m-0">
              <strong className="font-medium">{t('product.availableToReserveLabel')}</strong> {maxAvailable}{' '}
              {displayUnit} •{' '}
              <span className="inline-flex items-center gap-[var(--space-1)]">
                <AppIcon name="calendar" size="xs" className="shrink-0" />
                <strong className="font-medium">{t('product.estHarvestLabel')}</strong>{' '}
                {product.harvest_date ? formatDate(product.harvest_date, undefined, locale) : t('product.upcoming')}
              </span>
            </p>
          </div>
        </Alert>

        <div>
          <Input
            id="product-reserve-quantity"
            label={t('product.reservationQtyLabel', { unit: displayUnit })}
            type="number"
            min={minOrder}
            max={maxAvailable}
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            helperText={t('product.reservationQtyHelper', { min: minOrder, max: maxAvailable, unit: displayUnit })}
            required
          />
        </div>

        {/* Estimated Value */}
        {estimatedCost && (
          <div className="flex items-center justify-between gap-[var(--space-3)] p-[var(--space-3)] rounded-[var(--radius-card)] bg-surface border border-outline-variant">
            <span className="type-caption font-medium text-on-surface-variant">
              {t('product.estimatedHarvestValue')}
            </span>
            <span className="type-subtitle tabular-nums text-primary">
              {estimatedCost}
            </span>
          </div>
        )}

        <div className="flex justify-end gap-[var(--space-2)] pt-[var(--space-4)] border-t border-outline-variant">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={loading}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={loading}
            disabled={loading || maxAvailable <= 0}
            leftIcon={<AppIcon name="cart" size="sm" />}
          >
            {t('product.addToPrebookCart')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default CartPrebookModal;
