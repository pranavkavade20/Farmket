import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { Product } from '@/types';
import { productService } from '../services/productService';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  Input,
  Modal,
  Select,
  Switch,
} from '@/components/ui';
import { extractApiErrorMessage, formatCurrencyINR, resolveMediaUrl } from '@/lib/utils';
import {
  HARVEST_GRADE_OPTIONS,
  PRODUCT_UNIT_OPTIONS,
  getQuickEditFormValues,
  productQuickEditSchema,
  type ProductQuickEditFormValues,
} from '../schemas/productSchemas';
import { getPrimaryProductImage } from '../utils/inventoryHelpers';
import { ProductStatusBadge } from './ProductStatusBadge';

export interface QuickEditProductModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: (updated: Product) => void;
}

export const QuickEditProductModal: React.FC<QuickEditProductModalProps> = ({
  product,
  isOpen,
  onClose,
  onUpdated,
}) => {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProductQuickEditFormValues>({
    resolver: zodResolver(productQuickEditSchema),
    values: getQuickEditFormValues(product),
  });

  if (!product) return null;

  const primaryImage = getPrimaryProductImage(product);
  const imageUrl = primaryImage ? resolveMediaUrl(primaryImage.image) : null;
  const showImage = Boolean(imageUrl && failedImageSrc !== imageUrl);

  const handleModalClose = () => {
    setSubmitError(null);
    reset(getQuickEditFormValues(product));
    onClose();
  };

  const onSubmit = async (values: ProductQuickEditFormValues) => {
    setSubmitError(null);
    try {
      const updated = await productService.updateProduct(product.slug, {
        price: values.price,
        unit: values.unit,
        stock_quantity: Number.parseInt(values.stock_quantity, 10),
        minimum_order: Number.parseInt(values.minimum_order, 10),
        low_stock_threshold: Number.parseInt(values.low_stock_threshold, 10),
        harvest_lot_code: values.harvest_lot_code,
        harvest_grade: values.harvest_grade,
        shelf_life_days: values.shelf_life_days ? Number.parseInt(values.shelf_life_days, 10) : null,
        is_available: values.is_available,
        is_organic: values.is_organic,
      });
      toast.success(`Updated "${updated.name}"`);
      onUpdated(updated);
      onClose();
    } catch (error) {
      const message = extractApiErrorMessage(error, 'Failed to update product details.');
      setSubmitError(message);
      toast.error(message);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleModalClose}
      size="md"
      title={
        <span className="inline-flex items-center gap-2">
          <AppIcon name="sliders" size="md" className="text-primary" />
          <span>Quick Edit Listing</span>
        </span>
      }
      description={`Adjust live pricing, stock, and availability for ${product.name}`}
      showCloseButton
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-[var(--space-5)]">
        {/* Product Identity Banner */}
          <div className="flex items-center gap-[var(--space-3)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container-low p-[var(--space-3)]">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-outline-variant bg-surface-container flex items-center justify-center">
              {showImage && imageUrl ? (
                <img
                  src={imageUrl}
                  alt={product.name}
                  className="h-full w-full object-cover"
                  onError={() => setFailedImageSrc(imageUrl)}
                />
              ) : (
                <AppIcon name="leaf" size="md" className="text-on-surface-variant" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="type-title text-on-surface truncate">{product.name}</p>
                <ProductStatusBadge product={product} size="sm" />
              </div>
              <p className="mt-0.5 type-body-small text-on-surface-variant truncate">
                {product.category_name || 'Uncategorized'}
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {formatCurrencyINR(product.price, { maximumFractionDigits: 2 })} / {product.unit}
                </span>
              </p>
            </div>
          </div>

          {submitError && (
            <Alert variant="danger" title="Could not save changes">
              {submitError}
            </Alert>
          )}

          {/* Pricing & Unit */}
          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <Input
              label="Price (INR)"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              leftElement={<span className="type-label text-on-surface-variant">₹</span>}
              error={errors.price?.message}
              disabled={isSubmitting}
              {...register('price')}
            />

            <Select
              label="Measurement Unit"
              options={PRODUCT_UNIT_OPTIONS.map((opt) => ({
                label: opt.label,
                value: opt.value,
              }))}
              error={errors.unit?.message}
              disabled={isSubmitting}
              {...register('unit')}
            />
          </div>

          {/* Inventory Counts */}
          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <Input
              label="Available Stock"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              helperText={
                product.reserved_quantity > 0
                  ? `${product.reserved_quantity} ${product.unit} reserved in pre-bookings`
                  : 'Whole units ready for sale'
              }
              error={errors.stock_quantity?.message}
              disabled={isSubmitting}
              {...register('stock_quantity')}
            />

            <Input
              label="Minimum Order Quantity"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              helperText="Lowest quantity per checkout"
              error={errors.minimum_order?.message}
              disabled={isSubmitting}
              {...register('minimum_order')}
            />
          </div>

          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <Input
              label="Low-Stock Threshold"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              helperText="Alert level (private to you)"
              error={errors.low_stock_threshold?.message}
              disabled={isSubmitting}
              {...register('low_stock_threshold')}
            />

            <Input
              label="Harvest Lot Code"
              placeholder="e.g., LOT-2026-A1"
              error={errors.harvest_lot_code?.message}
              disabled={isSubmitting}
              {...register('harvest_lot_code')}
            />
          </div>

          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <Select
              label="Harvest Grade"
              options={HARVEST_GRADE_OPTIONS.map((opt) => ({
                label: opt.label,
                value: opt.value,
              }))}
              error={errors.harvest_grade?.message}
              disabled={isSubmitting}
              {...register('harvest_grade')}
            />

            <Input
              label="Shelf Life (Days)"
              type="number"
              min="1"
              max="365"
              step="1"
              inputMode="numeric"
              placeholder="Optional"
              error={errors.shelf_life_days?.message}
              disabled={isSubmitting}
              {...register('shelf_life_days')}
            />
          </div>

          {/* Toggles */}
          <div className="space-y-[var(--space-3)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container-low p-[var(--space-4)]">
            <Controller
              name="is_available"
              control={control}
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onChange={field.onChange}
                  disabled={isSubmitting}
                  label={
                    <span className="inline-flex items-center gap-2">
                      <span>Visible on Marketplace</span>
                  <Badge variant={field.value ? 'success' : 'neutral'} size="sm">
                        {field.value ? 'Live' : 'Hidden'}
                      </Badge>
                    </span>
                  }
                  description="Buyers can discover and purchase this item when live."
                />
              )}
            />

            <div className="border-t border-outline-variant pt-[var(--space-3)]">
              <Controller
                name="is_organic"
                control={control}
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={isSubmitting}
                    label="Certified Organic Produce"
                    description="Displays an organic badge on marketplace cards and details."
                  />
                )}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-[var(--space-2)] border-t border-outline-variant pt-[var(--space-4)]">
            <Button
              type="button"
              variant="outline"
              onClick={handleModalClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting || !isDirty}
              leftIcon={<AppIcon name="check" size="sm" />}
            >
              Save Changes
            </Button>
          </div>
      </form>
    </Modal>
  );
};
