import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/types';
import { AppIcon, Badge, Button, IconButton, IconLink, ProgressBar, Switch } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getCropStageLabel, getUnitLabel } from '@/i18n/labels';
import { cn, formatCurrencyINR, resolveMediaUrl } from '@/lib/utils';
import { getPrimaryProductImage, isLowStockProduct } from '../utils/inventoryHelpers';
import { ProductStatusBadge } from './ProductStatusBadge';

export interface ProductInventoryCardProps {
  product: Product;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onToggleAvailability: (product: Product) => void;
  onOpenStageUpdate?: (cropGrowthId: number) => void;
  onQuickRestock?: (product: Product) => void;
  onDuplicate?: (product: Product) => void;
  onViewHistory?: (product: Product) => void;
  isUpdating?: boolean;
}

export const ProductInventoryCard: React.FC<ProductInventoryCardProps> = ({
  product,
  onEdit,
  onDelete,
  onToggleAvailability,
  onOpenStageUpdate,
  onQuickRestock,
  onDuplicate,
  onViewHistory,
  isUpdating = false,
}) => {
  const { t, locale, plural } = useI18n();
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);

  const primaryImage = getPrimaryProductImage(product);
  const imageUrl = primaryImage ? resolveMediaUrl(primaryImage.image) : null;
  const showImage = Boolean(imageUrl && failedImageSrc !== imageUrl);

  const isOutOfStock = product.stock_quantity === 0;
  const isLowStock = isLowStockProduct(product);
  const unitLabel = getUnitLabel(t, product.unit);

  return (
    <article className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-outline-variant bg-surface-container-lowest transition-standard hover:border-outline hover:shadow-[var(--shadow-sm)]">
      {/* Thumbnail + Status Overlay */}
      <div className="relative h-44 overflow-hidden bg-surface-container">
        {showImage && imageUrl ? (
          <img
            src={imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            onError={() => setFailedImageSrc(imageUrl)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-on-surface-variant">
            <AppIcon name="leaf" size="xl" />
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <ProductStatusBadge product={product} size="sm" />
          {product.is_organic && (
            <Badge variant="brand" size="sm" dot>
              {t('marketplace.organic', 'Organic')}
            </Badge>
          )}
        </div>

        <div className="absolute right-3 top-3">
          {product.is_prebookable ? (
            <Badge variant="submitted" size="sm" dot>
              {t('inventory.filterPrebookable', 'Pre-bookable')}
            </Badge>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] bg-surface-container-lowest/90 px-2.5 py-1 type-caption text-on-surface backdrop-blur-xs">
              <AppIcon name="eye" size="xs" />
              <span className="tabular-nums">{product.views}</span>
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-[var(--space-4)]">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="type-overline text-on-surface-variant">
              {product.category_name || t('inventory.uncategorized', 'Uncategorized')}
            </p>
            <Link
              to={`/marketplace/${product.slug}`}
              className="mt-0.5 block truncate type-title text-on-surface hover:text-primary transition-standard"
              title={product.name}
            >
              {product.name}
            </Link>
          </div>

          <IconButton
            icon="arrow-up-right"
            size="responsive"
            label={t('inventory.viewInMarketAria', { name: product.name })}
            variant="standard"
            onClick={() => window.open(`/marketplace/${product.slug}`, '_blank', 'noopener,noreferrer')}
          />
        </div>

        {/* Crop growth strip when linked */}
        {(product.crop_stage || product.stage || product.active_crop_growth_id) && (
          <div className="mt-[var(--space-3)] rounded-[var(--radius-md)] border border-outline-variant bg-surface-container-low p-2.5">
            <ProgressBar
              value={product.progress_percentage ?? product.progress ?? 0}
              size="sm"
              showValue
              label={
                <span className="inline-flex items-center gap-1.5 text-primary truncate">
                  <AppIcon name="leaf" size="xs" />
                  <span className="truncate">
                    {product.crop_stage || product.stage
                      ? getCropStageLabel(t, product.crop_stage || product.stage)
                      : t('inventory.cropStageActive', 'Crop Stage Active')}
                  </span>
                </span>
              }
            />
          </div>
        )}

        {/* Pricing + Stock */}
        <div className="mt-[var(--space-3)] grid grid-cols-2 gap-2 border-y border-outline-variant py-3">
          <div>
            <p className="type-caption text-on-surface-variant">
              {t('inventory.unitPriceLabel', 'Unit Price')}
            </p>
            <p className="mt-0.5 type-subtitle text-on-surface tabular-nums">
              {formatCurrencyINR(product.price, { maximumFractionDigits: 2, locale })}
              <span className="ml-1 type-caption font-normal text-on-surface-variant">
                / {unitLabel}
              </span>
            </p>
          </div>

          <div className="text-right">
            <p className="type-caption text-on-surface-variant">
              {t('inventory.inStockLabel', 'In Stock')}
            </p>
            <p
              className={cn(
                'mt-0.5 type-subtitle tabular-nums',
                isOutOfStock
                  ? 'text-error'
                  : isLowStock
                  ? 'text-warning'
                  : 'text-on-surface'
              )}
            >
              {product.stock_quantity} {unitLabel}
            </p>
          </div>
        </div>

        {/* Stock & Pre-booking Alert Pills */}
        {(isLowStock ||
          isOutOfStock ||
          product.reservation_count > 0 ||
          Boolean(product.harvest_lot_code) ||
          Boolean(product.shelf_life_days)) && (
          <div className="mt-[var(--space-3)] flex flex-wrap items-center gap-1.5">
            {isOutOfStock && (
              <Badge variant="danger" size="sm">
                {t('inventory.filterOutOfStock', 'Out of Stock')}
              </Badge>
            )}
            {isLowStock && !isOutOfStock && (
              <Badge variant="warning" size="sm">
                {t('inventory.filterLowStock', 'Low Stock')}
              </Badge>
            )}
            {product.reservation_count > 0 && (
              <Badge variant="info" size="sm">
                {plural('inventory.prebookingsCount', product.reservation_count)}
              </Badge>
            )}
            {product.harvest_lot_code && (
              <Badge variant="neutral" size="sm">
                {t('inventory.lotBadge', { code: product.harvest_lot_code })}
              </Badge>
            )}
            {product.shelf_life_days ? (
              <Badge variant="neutral" size="sm">
                {t('inventory.shelfLifeBadge', { days: product.shelf_life_days })}
              </Badge>
            ) : null}
          </div>
        )}

        {/* Controls Footer */}
        <div className="mt-auto pt-[var(--space-4)] space-y-2.5">
          <div className="flex items-center justify-between rounded-[var(--radius-md)] bg-surface-container-low px-3 py-2">
            <span className="type-label-small text-on-surface-variant">
              {t('inventory.marketplaceStatus', 'Marketplace Status')}
            </span>
            <Switch
              size="responsive"
              checked={product.is_available}
              onChange={() => onToggleAvailability(product)}
              disabled={isUpdating}
              aria-label={t('inventory.toggleAvailAria', { name: product.name })}
              label={
                <span className={product.is_available ? 'text-primary' : 'text-on-surface-variant'}>
                  {product.is_available
                    ? t('inventory.kpiLive', 'Live')
                    : t('inventory.filterHidden', 'Hidden')}
                </span>
              }
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onQuickRestock && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onQuickRestock(product)}
                leftIcon={<AppIcon name="plus-circle" size="sm" />}
              >
                {t('inventory.restockBtn', 'Restock')}
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => onEdit(product)}
              leftIcon={<AppIcon name="sliders" size="sm" />}
            >
              {t('inventory.quickEditBtn', 'Quick Edit')}
            </Button>

            <Link
              to={`/dashboard/products/${product.slug}/edit`}
              className="relative inline-flex min-h-[var(--size-control-sm-h)] items-center justify-center gap-1.5 rounded-[var(--radius-button)] border border-outline-variant bg-surface px-[var(--space-3)] py-1.5 type-label-medium text-on-surface hover:bg-surface-container transition-standard whitespace-nowrap state focus-ring touch-target"
              title={t('inventory.openFullEditorTitle', 'Open full product editor')}
            >
              <AppIcon name="edit" size="sm" />
              <span>{t('common.edit', 'Edit')}</span>
            </Link>

            {onDuplicate && (
              <IconButton
                icon="layers"
                size="responsive"
                label={t('inventory.duplicateAria', { name: product.name })}
                variant="standard"
                disabled={isUpdating}
                onClick={() => onDuplicate(product)}
              />
            )}

            {onViewHistory && (
              <IconButton
                icon="clock"
                size="responsive"
                label={t('inventory.historyAria', { name: product.name })}
                variant="standard"
                onClick={() => onViewHistory(product)}
              />
            )}

            {product.active_crop_growth_id && onOpenStageUpdate ? (
              <IconButton
                icon="refresh"
                size="responsive"
                label={t('inventory.updateStageAria', { name: product.name })}
                variant="tonal"
                onClick={() => onOpenStageUpdate(product.active_crop_growth_id!)}
              />
            ) : (
              <IconLink
                to="/farmer/crops"
                icon="leaf"
                size="responsive"
                variant="standard"
                className="border border-outline-variant hover:bg-surface-container hover:text-primary"
                title={t('inventory.openTimelineTitle', 'Open crop timeline')}
                label={t('inventory.openTimelineAria', { name: product.name })}
              />
            )}

            <IconButton
              icon="trash"
              size="responsive"
              label={t('inventory.deleteAria', { name: product.name })}
              variant="standard"
              className="text-error hover:bg-error-container/50"
              onClick={() => onDelete(product)}
            />
          </div>
        </div>
      </div>
    </article>
  );
};
