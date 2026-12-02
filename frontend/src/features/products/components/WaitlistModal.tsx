import React, { useState } from 'react';
import { Button, Input, Modal, Alert, Icon } from '@/components/ui';
import type { Product } from '@/types';
import { productService } from '../services/productService';
import { formatNumber } from '@/lib/utils/format';
import { toast } from 'sonner';

export interface WaitlistModalProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
}

export const WaitlistModal: React.FC<WaitlistModalProps> = ({ product, isOpen, onClose }) => {
  const minOrder = Math.max(1, product.minimum_order || 1);
  const [quantity, setQuantity] = useState<number>(minOrder);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(quantity) || quantity < minOrder) {
      toast.error(`Minimum requested quantity is ${formatNumber(minOrder, 0)} ${product.unit}.`);
      return;
    }

    try {
      setLoading(true);
      await productService.waitlistProduct(product.slug, quantity);
      toast.success(`You've joined the waitlist for ${product.name}.`);
      onClose();
    } catch {
      toast.error('Failed to join waitlist. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Join Waitlist: ${product.name}`}
      description="Be alerted when fresh allocations or next-cycle harvest spots become available."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-[var(--space-4)]">
        <Alert variant="warning" icon={<Icon name="notifications" size="sm" />}>
          <p className="type-caption text-on-surface leading-relaxed m-0">
            This crop allocation is currently fully committed. Joining the waitlist gives you priority access if the farmer increases estimated yield or an existing reservation cancels.
          </p>
        </Alert>

        <div>
          <Input
            id="waitlist-quantity"
            label={`Desired Quantity (${product.unit}) *`}
            type="number"
            min={minOrder}
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            helperText={`Minimum ${formatNumber(minOrder, 0)} ${product.unit}. Helps the farmer gauge extra demand for this harvest cycle.`}
            required
          />
        </div>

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
            leftIcon={<Icon name="notifications" size="sm" />}
          >
            Join Waitlist
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default WaitlistModal;
