import React, { useState } from 'react';
import { toast } from 'sonner';
import type { Product } from '@/types';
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
import { extractApiErrorMessage } from '@/lib/utils';
import { getHarvestGradeOptions } from '../schemas/productSchemas';
import { productService } from '../services/productService';

export interface QuickRestockModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onRestocked: (updated: Product) => void;
}

export const QuickRestockModal: React.FC<QuickRestockModalProps> = ({
  product,
  isOpen,
  onClose,
  onRestocked,
}) => {
  const { t } = useI18n();
  const [mode, setMode] = useState<'add' | 'set'>('add');
  const [quantity, setQuantity] = useState<string>('10');
  const [harvestLotCode, setHarvestLotCode] = useState<string>(product?.harvest_lot_code || '');
  const [harvestGrade, setHarvestGrade] = useState<'' | 'grade_a' | 'grade_b' | 'heirloom'>(
    (product?.harvest_grade as '' | 'grade_a' | 'grade_b' | 'heirloom') || ''
  );
  const [shelfLifeDays, setShelfLifeDays] = useState<string>(
    product?.shelf_life_days != null ? String(product.shelf_life_days) : ''
  );
  const [lowStockThreshold, setLowStockThreshold] = useState<string>(
    String(product?.low_stock_threshold ?? 5)
  );
  const [harvestDate, setHarvestDate] = useState<string>(product?.harvest_date || '');
  const [storageTip, setStorageTip] = useState<string>(product?.storage_tip || '');
  const [isAvailable, setIsAvailable] = useState<boolean>(Boolean(product?.is_available));
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (!product) return null;

  const unitLabel = getUnitLabel(t, product.unit);
  const parsedQty = Number(quantity);
  const validQty = Number.isInteger(parsedQty) && (mode === 'add' ? parsedQty >= 1 : parsedQty >= 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validQty) {
      setSubmitError(
        mode === 'add'
          ? t('inventory.errAddWhole', 'Enter a whole number of at least 1 unit to add.')
          : t('inventory.errSetWhole', 'Exact stock quantity must be a whole number (0 or more).')
      );
      return;
    }

    const parsedShelfLife = shelfLifeDays.trim() === '' ? null : Number(shelfLifeDays);
    if (
      parsedShelfLife !== null &&
      (!Number.isInteger(parsedShelfLife) || parsedShelfLife < 1 || parsedShelfLife > 365)
    ) {
      setSubmitError(t('inventory.errShelfLife', 'Shelf life must be between 1 and 365 days.'));
      return;
    }

    const parsedThreshold = Number(lowStockThreshold);
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setSubmitError(t('inventory.errThreshold', 'Low-stock threshold must be 0 or greater.'));
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await productService.quickRestock(product.slug, {
        ...(mode === 'add' ? { add_quantity: parsedQty } : { set_quantity: parsedQty }),
        harvest_lot_code: harvestLotCode.trim(),
        harvest_grade: harvestGrade,
        shelf_life_days: parsedShelfLife,
        low_stock_threshold: parsedThreshold,
        storage_tip: storageTip.trim(),
        harvest_date: harvestDate.trim() || null,
        is_available: isAvailable,
        reason: mode === 'add' ? 'quick_restock' : 'manual_adjustment',
      });
      toast.success(
        t('inventory.restockUpdatedToast', {
          name: updated.name,
          stock: updated.stock_quantity,
          unit: getUnitLabel(t, updated.unit),
        })
      );
      onRestocked(updated);
      onClose();
    } catch (error) {
      setSubmitError(
        extractApiErrorMessage(error, t('inventory.restockError', 'Failed to restock product.'))
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={t('inventory.restockTitle', { name: product.name })}
      description={t('inventory.restockDesc', {
        stock: product.stock_quantity,
        unit: unitLabel,
      })}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-[var(--space-4)]">
        {submitError && <Alert variant="danger" title={submitError} />}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-outline-variant bg-surface-container-low p-3">
          <div>
            <p className="type-label text-on-surface">
              {t('inventory.adjustmentMode', 'Adjustment Mode')}
            </p>
            <p className="type-caption text-on-surface-variant">
              {t('inventory.adjustmentModeDesc', 'Add newly harvested crates or set exact available stock')}
            </p>
          </div>
          <div className="inline-flex rounded-[var(--radius-button)] border border-outline-variant bg-surface p-1">
            <button
              type="button"
              onClick={() => setMode('add')}
              className={`px-3 py-1 rounded-[var(--radius-sm)] type-label-small transition-standard ${
                mode === 'add'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t('inventory.modeAddStock', '+ Add Stock')}
            </button>
            <button
              type="button"
              onClick={() => setMode('set')}
              className={`px-3 py-1 rounded-[var(--radius-sm)] type-label-small transition-standard ${
                mode === 'set'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t('inventory.modeSetExact', 'Set Exact')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
          <Input
            label={
              mode === 'add'
                ? t('inventory.qtyToAddLabel', { unit: unitLabel })
                : t('inventory.newStockLabel', { unit: unitLabel })
            }
            type="number"
            min={mode === 'add' ? '1' : '0'}
            step="1"
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            disabled={submitting}
          />
          <Input
            label={t('inventory.harvestLotCodeLabel', 'Harvest Lot Code')}
            placeholder={t('inventory.harvestLotPlaceholder', 'e.g., LOT-2026-B4')}
            value={harvestLotCode}
            onChange={(e) => setHarvestLotCode(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-3">
          <Select
            label={t('productForm.harvestGrade', 'Harvest Grade')}
            value={harvestGrade}
            onChange={(e) =>
              setHarvestGrade(e.target.value as '' | 'grade_a' | 'grade_b' | 'heirloom')
            }
            options={getHarvestGradeOptions(t).map((opt) => ({
              label: opt.label,
              value: opt.value,
            }))}
            disabled={submitting}
          />
          <Input
            label={t('productForm.shelfLifeDays', 'Shelf Life (Days)')}
            type="number"
            min="1"
            max="365"
            step="1"
            placeholder={t('common.optional', 'Optional')}
            value={shelfLifeDays}
            onChange={(e) => setShelfLifeDays(e.target.value)}
            disabled={submitting}
          />
          <Input
            label={t('productForm.lowStockThreshold', 'Low-Stock Threshold')}
            type="number"
            min="0"
            step="1"
            value={lowStockThreshold}
            onChange={(e) => setLowStockThreshold(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
          <Input
            label={t('productForm.harvestDate', 'Harvest Date')}
            type="date"
            value={harvestDate}
            onChange={(e) => setHarvestDate(e.target.value)}
            disabled={submitting}
          />
          <Input
            label={t('productForm.storageTip', 'Storage Tip')}
            placeholder={t('productForm.storageTipPlaceholder', 'e.g., Store cool at 4–8°C away from sunlight')}
            value={storageTip}
            onChange={(e) => setStorageTip(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="rounded-[var(--radius-md)] border border-outline-variant bg-surface-container-low p-3">
          <Switch
            checked={isAvailable}
            onChange={(checked: boolean) => setIsAvailable(checked)}
            disabled={submitting}
            label={
              <span className="inline-flex items-center gap-2">
                <span>{t('inventory.liveInMarketSwitch', 'Live in Marketplace')}</span>
                <Badge variant={isAvailable ? 'success' : 'neutral'} size="sm">
                  {isAvailable ? t('inventory.kpiLive', 'Live') : t('inventory.filterHidden', 'Hidden')}
                </Badge>
              </span>
            }
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-[var(--space-2)] border-t border-outline-variant pt-[var(--space-4)]">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={submitting}
            leftIcon={<AppIcon name="plus-circle" size="sm" />}
          >
            {t('inventory.applyRestockBtn', 'Apply Restock')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
