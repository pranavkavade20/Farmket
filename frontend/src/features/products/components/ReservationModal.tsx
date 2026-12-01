import React, { useState } from 'react';
import { Button, Input, Modal, Alert, Icon } from '@/components/ui';
import type { Product } from '@/types';
import { orderService } from '@/features/orders/services/orderService';
import { toast } from 'sonner';

export interface ProductReservationModalProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
}

export const ReservationModal: React.FC<ProductReservationModalProps> = ({
  product,
  isOpen,
  onClose,
}) => {
  const [quantity, setQuantity] = useState<number>(product.minimum_order || 1);
  const [loading, setLoading] = useState(false);

  const minOrder = product.minimum_order || 1;
  const maxAvailable = product.available_quantity || 0;

  const unitPrice = parseFloat(product.price || '0');
  const estimatedCost =
    !isNaN(unitPrice) && unitPrice > 0 && quantity > 0
      ? new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: 'INR',
          maximumFractionDigits: 0,
        }).format(quantity * unitPrice)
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
      toast.success(`${product.name} added to your pre-booking cart!`);
      onClose();
    } catch {
      toast.error('Failed to reserve harvest. Please try again.');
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
        <Alert variant="info" icon={<Icon name="eco" size="sm" />}>
          <div className="space-y-[var(--space-1)]">
            <p className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-secondary-container m-0">
              Harvest Details
            </p>
            <p className="[font:var(--type-caption)] text-on-secondary-container m-0">
              <strong className="font-medium">Available to Reserve:</strong> {maxAvailable}{' '}
              {product.unit} •{' '}
              <span className="inline-flex items-center gap-[var(--space-1)]">
                <Icon name="calendar_month" className="w-3.5 h-3.5 shrink-0" />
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
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant">
              Estimated Harvest Value
            </span>
            <span className="[font:var(--type-subtitle)] tabular-nums text-primary">
              {estimatedCost}
            </span>
          </div>
        )}

        <div className="flex justify-end gap-[var(--space-2)] pt-[var(--space-4)] border-t border-outline-variant">
          <Button
            type="button"
            variant="text"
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
            leftIcon={<Icon name="shopping_cart" size="sm" />}
          >
            Add to Pre-booking Cart
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default ReservationModal;
