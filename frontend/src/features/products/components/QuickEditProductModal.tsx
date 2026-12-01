import React, { useState } from 'react';
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalContent,
  ModalFooter,
  Button,
  Input,
  Select,
  Switch,
  Badge,
  Icon,
} from '@/components/ui';
import { productService } from '../services/productService';
import type { Product } from '@/types';
import { toast } from 'sonner';

interface QuickEditProductModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedProduct: Product) => void;
}

type UnitType = 'kg' | 'g' | 'l' | 'unit' | 'dozen';

const UNIT_OPTIONS = [
  { value: 'kg', label: 'Kilogram (kg)' },
  { value: 'g', label: 'Gram (g)' },
  { value: 'l', label: 'Liter (L)' },
  { value: 'unit', label: 'Single Unit' },
  { value: 'dozen', label: 'Dozen (12 pcs)' },
];

interface QuickEditFormProps {
  product: Product;
  onClose: () => void;
  onSuccess: (updatedProduct: Product) => void;
}

const QuickEditForm: React.FC<QuickEditFormProps> = ({ product, onClose, onSuccess }) => {
  const [price, setPrice] = useState(product.price ? String(parseFloat(product.price)) : '');
  const [unit, setUnit] = useState<UnitType>(product.unit || 'kg');
  const [stockQuantity, setStockQuantity] = useState(String(product.stock_quantity ?? 0));
  const [minOrder, setMinOrder] = useState(String(product.minimum_order ?? 1));
  const [isAvailable, setIsAvailable] = useState(Boolean(product.is_available));
  const [isOrganic, setIsOrganic] = useState(Boolean(product.is_organic));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const primaryImage =
    product.images?.find((img) => img.is_primary)?.image ?? product.images?.[0]?.image;

  const validate = () => {
    const errs: Record<string, string> = {};
    const parsedPrice = parseFloat(price);
    const parsedStock = parseInt(stockQuantity, 10);
    const parsedMinOrder = parseInt(minOrder, 10);

    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      errs.price = 'Price must be greater than ₹0';
    }
    if (isNaN(parsedStock) || parsedStock < 0) {
      errs.stock = 'Stock quantity cannot be negative';
    }
    if (isNaN(parsedMinOrder) || parsedMinOrder < 1) {
      errs.minOrder = 'Minimum order must be at least 1';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const updated = await productService.updateProduct(product.slug, {
        price: price,
        unit: unit,
        stock_quantity: parseInt(stockQuantity, 10),
        minimum_order: parseInt(minOrder, 10),
        is_available: isAvailable,
        is_organic: isOrganic,
      });

      toast.success(`Inventory for "${updated.name}" updated successfully`);
      onSuccess(updated);
      onClose();
    } catch {
      toast.error('Failed to update product. Please check your inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      <ModalHeader className="pb-4 border-b border-outline-variant">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-[var(--radius-md)] bg-primary-container flex items-center justify-center text-on-primary-container shrink-0">
            <Icon name="inventory_2" size="md" aria-hidden="true" />
          </div>
          <div>
            <ModalTitle className="[font:var(--type-title-large)] text-on-surface">
              Quick Adjust Inventory
            </ModalTitle>
            <ModalDescription className="[font:var(--type-body-small)] text-on-surface-variant">
              Update stock levels, unit pricing, and availability in real-time.
            </ModalDescription>
          </div>
        </div>
      </ModalHeader>

      <ModalContent className="py-4 space-y-4">
        {/* Product Summary Header Banner */}
        <div className="flex items-center gap-3 p-3 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
          <div className="h-12 w-12 rounded-[var(--radius-sm)] bg-surface border border-outline-variant overflow-hidden shrink-0 flex items-center justify-center">
            {primaryImage ? (
              <img
                src={primaryImage}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <Icon name="inventory_2" size="md" className="text-on-surface-variant" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="[font:var(--type-title-small)] text-on-surface truncate">{product.name}</h4>
              {product.is_organic && (
                <Badge variant="success" size="sm" autoIcon={false}>
                  Organic
                </Badge>
              )}
            </div>
            <p className="[font:var(--type-label-small)] text-on-surface-variant uppercase tracking-wider mt-0.5 tabular-nums">
              {product.category_name || 'Produce'} • {product.views} Views
            </p>
          </div>
        </div>

        {/* Pricing & Unit */}
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
          <Input
            label="Unit Price (₹) *"
            type="number"
            step="0.01"
            min="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0.00"
            icon={<Icon name="currency_rupee" size="sm" />}
            error={errors.price}
            required
          />

          <Select
            label="Selling Unit *"
            value={unit}
            onChange={(e) => setUnit(e.target.value as UnitType)}
            options={UNIT_OPTIONS}
          />
        </div>

        {/* Stock Quantity & Min Order */}
        <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-3">
          <Input
            label={`Current Stock (${unit}) *`}
            type="number"
            min="0"
            value={stockQuantity}
            onChange={(e) => setStockQuantity(e.target.value)}
            placeholder="0"
            icon={<Icon name="layers" size="sm" />}
            error={errors.stock}
            required
          />

          <Input
            label={`Minimum Order Quantity (${unit})`}
            type="number"
            min="1"
            value={minOrder}
            onChange={(e) => setMinOrder(e.target.value)}
            placeholder="1"
            icon={<Icon name="shopping_cart" size="sm" />}
            error={errors.minOrder}
          />
        </div>

        {/* Availability & Organic Switches */}
        <div className="space-y-3 pt-2 border-t border-outline-variant">
          <div className="p-3 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
            <Switch
              checked={isAvailable}
              onChange={setIsAvailable}
              label="Available on Marketplace"
              description={
                isAvailable
                  ? 'Buyers can find and purchase this produce immediately.'
                  : 'Hidden from public search and marketplace catalog.'
              }
            />
          </div>

          <div className="p-3 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant">
            <Switch
              checked={isOrganic}
              onChange={setIsOrganic}
              label={
                <span className="flex items-center gap-1.5">
                  <Icon name="verified_user" size="sm" className="text-primary" aria-hidden="true" /> Certified Organic Produce
                </span>
              }
              description="Show organic harvest verification badge on marketplace cards."
            />
          </div>
        </div>
      </ModalContent>

      <ModalFooter className="pt-3 border-t border-outline-variant flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="filled"
          size="sm"
          isLoading={isSubmitting}
          disabled={isSubmitting}
        >
          Save Adjustments
        </Button>
      </ModalFooter>
    </form>
  );
};

export const QuickEditProductModal: React.FC<QuickEditProductModalProps> = ({
  product,
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!product) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <QuickEditForm
        key={product.slug}
        product={product}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
};

export default QuickEditProductModal;
