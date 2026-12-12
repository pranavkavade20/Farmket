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
import { extractApiErrorMessage } from '@/lib/utils';
import { HARVEST_GRADE_OPTIONS } from '../schemas/productSchemas';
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

  const parsedQty = Number(quantity);
  const validQty = Number.isInteger(parsedQty) && (mode === 'add' ? parsedQty >= 1 : parsedQty >= 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validQty) {
      setSubmitError(
        mode === 'add'
          ? 'Enter a whole number of at least 1 unit to add.'
          : 'Exact stock quantity must be a whole number (0 or more).'
      );
      return;
    }

    const parsedShelfLife = shelfLifeDays.trim() === '' ? null : Number(shelfLifeDays);
    if (
      parsedShelfLife !== null &&
      (!Number.isInteger(parsedShelfLife) || parsedShelfLife < 1 || parsedShelfLife > 365)
    ) {
      setSubmitError('Shelf life must be between 1 and 365 days.');
      return;
    }

    const parsedThreshold = Number(lowStockThreshold);
    if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0) {
      setSubmitError('Low-stock threshold must be 0 or greater.');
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
        `Updated "${updated.name}" stock to ${updated.stock_quantity} ${updated.unit}`
      );
      onRestocked(updated);
      onClose();
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, 'Failed to restock product.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={`Quick Restock · ${product.name}`}
      description={`Current stock: ${product.stock_quantity} ${product.unit}. Updating stock records an immutable inventory log and notifies waitlisted buyers if stock reopens.`}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-[var(--space-4)]">
        {submitError && <Alert variant="danger" title={submitError} />}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-outline-variant bg-surface-container-low p-3">
          <div>
            <p className="type-label text-on-surface">Adjustment Mode</p>
            <p className="type-caption text-on-surface-variant">
              Add newly harvested crates or set exact available stock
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
              + Add Stock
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
              Set Exact
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
          <Input
            label={mode === 'add' ? `Quantity to Add (${product.unit})` : `New Stock (${product.unit})`}
            type="number"
            min={mode === 'add' ? '1' : '0'}
            step="1"
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            disabled={submitting}
          />
          <Input
            label="Harvest Lot Code"
            placeholder="e.g., LOT-2026-B4"
            value={harvestLotCode}
            onChange={(e) => setHarvestLotCode(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-3">
          <Select
            label="Harvest Grade"
            value={harvestGrade}
            onChange={(e) =>
              setHarvestGrade(e.target.value as '' | 'grade_a' | 'grade_b' | 'heirloom')
            }
            options={HARVEST_GRADE_OPTIONS.map((opt) => ({
              label: opt.label,
              value: opt.value,
            }))}
            disabled={submitting}
          />
          <Input
            label="Shelf Life (Days)"
            type="number"
            min="1"
            max="365"
            step="1"
            placeholder="Optional"
            value={shelfLifeDays}
            onChange={(e) => setShelfLifeDays(e.target.value)}
            disabled={submitting}
          />
          <Input
            label="Low-Stock Threshold"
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
            label="Harvest Date"
            type="date"
            value={harvestDate}
            onChange={(e) => setHarvestDate(e.target.value)}
            disabled={submitting}
          />
          <Input
            label="Storage Tip"
            placeholder="e.g., Store cool & dry away from sunlight"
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
                <span>Live in Marketplace</span>
                <Badge variant={isAvailable ? 'success' : 'neutral'} size="sm">
                  {isAvailable ? 'Live' : 'Hidden'}
                </Badge>
              </span>
            }
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-[var(--space-2)] border-t border-outline-variant pt-[var(--space-4)]">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={submitting}
            leftIcon={<AppIcon name="plus-circle" size="sm" />}
          >
            Apply Restock
          </Button>
        </div>
      </form>
    </Modal>
  );
};
