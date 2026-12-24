import React, { useState } from 'react';
import { Alert, AppIcon, Button, Input, Modal } from '@/components/ui';
import type { Product } from '@/types';
import { productService } from '../services/productService';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { formatNumber } from '@/lib/utils/format';
import { toast } from 'sonner';

export interface WaitlistModalProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
}

export const WaitlistModal: React.FC<WaitlistModalProps> = ({ product, isOpen, onClose }) => {
  const { t } = useI18n();
  const displayUnit = getUnitLabel(t, product.unit);
  const minOrder = Math.max(1, product.minimum_order || 1);
  const [quantity, setQuantity] = useState<number>(minOrder);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(quantity) || quantity < minOrder) {
      toast.error(t('product.waitlistMinError', { min: formatNumber(minOrder, 0), unit: displayUnit }));
      return;
    }

    try {
      setLoading(true);
      await productService.waitlistProduct(product.slug, quantity);
      toast.success(t('product.waitlistJoinedToast', { name: product.name }));
      onClose();
    } catch {
      toast.error(t('product.waitlistFailToast'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('product.waitlistModalTitle', { name: product.name })}
      description={t('product.waitlistModalDesc')}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-[var(--space-4)]">
        <Alert variant="warning" icon={<AppIcon name="bell" size="sm" />}>
          <p className="type-caption text-on-surface leading-relaxed m-0">
            {t('product.waitlistAlertBody')}
          </p>
        </Alert>

        <div>
          <Input
            id="waitlist-quantity"
            label={t('product.waitlistQtyLabel', { unit: displayUnit })}
            type="number"
            min={minOrder}
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            helperText={t('product.waitlistQtyHelper', { min: formatNumber(minOrder, 0), unit: displayUnit })}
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
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={loading}
            leftIcon={<AppIcon name="bell" size="sm" />}
          >
            {t('product.joinWaitlistBtn')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default WaitlistModal;
