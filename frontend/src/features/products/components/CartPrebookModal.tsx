import React, { useState } from 'react';
import { Alert, AppIcon, Button, Input, Modal } from '@/components/ui';
import type { Product } from '@/types';
import { useCart } from '@/features/buyer';
import { orderService } from '@/features/orders/services/orderService';
import { extractApiErrorMessage } from '@/lib/utils';
import { formatCurrencyINR, parseNumericValue } from '@/lib/utils/format';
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
  const { refreshCart } = useCart();
  const [quantity, setQuantity] = useState<number>(product.minimum_order || 1);
  const [loading, setLoading] = useState(false);

  const minOrder = product.minimum_order || 1;
  const maxAvailable = product.available_quantity || 0;

  const unitPrice = parseNumericValue(product.price);
  const estimatedCost =
    unitPrice > 0 && quantity > 0
      ? formatCurrencyINR(quantity * unitPrice)
      : null;

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity > maxAvailable) {
      toast.error(`Only ${maxAvailable} ${product.unit} available for reservation.`);
      return;
    }
    if (quantity < minOrder) {
      toast.error(`Minimum order quantity is ${minOrder} ${product.unit}.`);
      return;
    }

    try {
      setLoading(true);
      await orderService.addToCart(product.id, quantity, true);
      await refreshCart();
      toast.success(`${product.name} added to your pre-booking cart!`);
      onClose();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, 'Failed to reserve harvest. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Pre-Order Harvest: ${product.name}`}
      description="Secure fresh farm produce directly from the grower before harvest day."
      size="sm"
    >
      <form onSubmit={handleReserve} className="space-y-[var(--space-4)]">
        <Alert variant="info" icon={<AppIcon name="leaf" size="sm" />}>
          <div className="space-y-[var(--space-1)]">
            <p className="type-overline text-on-secondary-container m-0">
              Harvest Details
            </p>
            <p className="type-caption text-on-secondary-container m-0">
              <strong className="font-medium">Available to Reserve:</strong> {maxAvailable}{' '}
              {product.unit} •{' '}
              <span className="inline-flex items-center gap-[var(--space-1)]">
                <AppIcon name="calendar" size="xs" className="shrink-0" />
                <strong className="font-medium">Est. Harvest:</strong>{' '}
                {product.harvest_date || 'Upcoming'}
              </span>
            </p>
          </div>
        </Alert>

        <div>
          <Input
            id="product-reserve-quantity"
            label={`Reservation Quantity (${product.unit}) *`}
            type="number"
            min={minOrder}
            max={maxAvailable}
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            helperText={`Minimum order is ${minOrder} ${product.unit}. Available: ${maxAvailable} ${product.unit}`}
            required
          />
        </div>

        {/* Estimated Value */}
        {estimatedCost && (
          <div className="flex items-center justify-between gap-[var(--space-3)] p-[var(--space-3)] rounded-[var(--radius-card)] bg-surface border border-outline-variant">
            <span className="type-caption font-medium text-on-surface-variant">
              Estimated Harvest Value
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
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={loading}
            disabled={loading || maxAvailable <= 0}
            leftIcon={<AppIcon name="cart" size="sm" />}
          >
            Add to Pre-booking Cart
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default CartPrebookModal;
