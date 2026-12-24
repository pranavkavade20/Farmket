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
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { extractApiErrorMessage, formatCurrencyINR, resolveMediaUrl } from '@/lib/utils';
import {
  getHarvestGradeOptions,
  getProductUnitOptions,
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
  const { t, locale } = useI18n();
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
      toast.success(t('inventory.quickEditUpdated', { name: updated.name }));
      onUpdated(updated);
      onClose();
    } catch (error) {
      const message = extractApiErrorMessage(
        error,
        t('inventory.quickEditError', 'Failed to update product details.')
      );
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
          <span>{t('inventory.quickEditTitle', 'Quick Edit Listing')}</span>
        </span>
      }
      description={t('inventory.quickEditDesc', { name: product.name })}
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
                {product.category_name || t('inventory.uncategorized', 'Uncategorized')}
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {formatCurrencyINR(product.price, { maximumFractionDigits: 2, locale })} /{' '}
                  {getUnitLabel(t, product.unit)}
                </span>
              </p>
            </div>
          </div>

          {submitError && (
            <Alert variant="danger" title={t('inventory.quickEditSaveError', 'Could not save changes')}>
              {submitError}
            </Alert>
          )}

          {/* Pricing & Unit */}
          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <Input
              label={t('productForm.priceInr', 'Price (INR)')}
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
              label={t('productForm.measurementUnit', 'Measurement Unit')}
              options={getProductUnitOptions(t).map((opt) => ({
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
              label={t('productForm.availableStock', 'Available Stock')}
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              helperText={
                product.reserved_quantity > 0
                  ? t('inventory.reservedHelper', {
                      qty: product.reserved_quantity,
                      unit: getUnitLabel(t, product.unit),
                    })
                  : t('inventory.wholeUnitsHelper', 'Whole units ready for sale')
              }
              error={errors.stock_quantity?.message}
              disabled={isSubmitting}
              {...register('stock_quantity')}
            />

            <Input
              label={t('productForm.minOrderQty', 'Minimum Order Quantity')}
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              helperText={t('inventory.minOrderHelper', 'Lowest quantity per checkout')}
              error={errors.minimum_order?.message}
              disabled={isSubmitting}
              {...register('minimum_order')}
            />
          </div>

          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <Input
              label={t('productForm.lowStockThreshold', 'Low-Stock Threshold')}
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              helperText={t('inventory.thresholdHelper', 'Alert level (private to you)')}
              error={errors.low_stock_threshold?.message}
              disabled={isSubmitting}
              {...register('low_stock_threshold')}
            />

            <Input
              label={t('inventory.harvestLotCodeLabel', 'Harvest Lot Code')}
              placeholder={t('inventory.harvestLotPlaceholder', 'e.g., LOT-2026-B4')}
              error={errors.harvest_lot_code?.message}
              disabled={isSubmitting}
              {...register('harvest_lot_code')}
            />
          </div>

          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <Select
              label={t('productForm.harvestGrade', 'Harvest Grade')}
              options={getHarvestGradeOptions(t).map((opt) => ({
                label: opt.label,
                value: opt.value,
              }))}
              error={errors.harvest_grade?.message}
              disabled={isSubmitting}
              {...register('harvest_grade')}
            />

            <Input
              label={t('productForm.shelfLifeDays', 'Shelf Life (Days)')}
              type="number"
              min="1"
              max="365"
              step="1"
              inputMode="numeric"
              placeholder={t('common.optional', 'Optional')}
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
                      <span>{t('productForm.mobileVisibleTitle', 'Visible in Marketplace')}</span>
                      <Badge variant={field.value ? 'success' : 'neutral'} size="sm">
                        {field.value
                          ? t('inventory.kpiLive', 'Live')
                          : t('inventory.filterHidden', 'Hidden')}
                      </Badge>
                    </span>
                  }
                  description={t(
                    'inventory.visibleOnMarketDesc',
                    'Buyers can discover and purchase this item when live.'
                  )}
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
                    label={t('productForm.certifiedOrganic', 'Certified Organic Produce')}
                    description={t(
                      'inventory.organicBadgeDesc',
                      'Displays an organic badge on marketplace cards and details.'
                    )}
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
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting || !isDirty}
              leftIcon={<AppIcon name="check" size="sm" />}
            >
              {t('common.saveChanges', 'Save Changes')}
            </Button>
          </div>
      </form>
    </Modal>
  );
};
