import React, { useState } from 'react';
import { Button, Input, Modal, Alert, Icon } from '@/components/ui';
import type { Product } from '@/types';
import { productService } from '../services/productService';
import { toast } from 'sonner';

export interface WaitlistModalProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
}

export const WaitlistModal: React.FC<WaitlistModalProps> = ({ product, isOpen, onClose }) => {
  const [quantity, setQuantity] = useState<number>(product.minimum_order || 1);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await productService.waitlistProduct(product.slug, quantity);
      toast.success(`You've joined the waitlist for ${product.name}! We'll notify you first.`);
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
      description="Be immediately alerted when fresh allocations or next-cycle harvest spots become available."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-[var(--space-4)]">
        <Alert variant="warning" icon={<Icon name="notifications" size="sm" />}>
          <p className="[font:var(--type-caption)] text-on-surface leading-relaxed m-0">
            This crop allocation is currently fully committed. Joining the waitlist gives you priority access if the farmer increases estimated yield or if an existing reservation cancels.
          </p>
        </Alert>

        <div>
          <Input
            id="waitlist-quantity"
            label={`Desired Quantity (${product.unit}) *`}
            type="number"
            min={product.minimum_order || 1}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            helperText="Lets the farmer gauge extra demand for this harvest cycle."
            required
          />
        </div>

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
            leftIcon={<Icon name="auto_awesome" size="sm" />}
          >
            Join Waitlist
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default WaitlistModal;
