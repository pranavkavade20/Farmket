import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/types';
import { AppIcon, Badge, Button, IconButton, IconLink, ProgressBar, Switch } from '@/components/ui';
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
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);

  const primaryImage = getPrimaryProductImage(product);
  const imageUrl = primaryImage ? resolveMediaUrl(primaryImage.image) : null;
  const showImage = Boolean(imageUrl && failedImageSrc !== imageUrl);

  const isOutOfStock = product.stock_quantity === 0;
  const isLowStock = isLowStockProduct(product);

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
              Organic
            </Badge>
          )}
        </div>

        <div className="absolute right-3 top-3">
          {product.is_prebookable ? (
            <Badge variant="submitted" size="sm" dot>
              Pre-bookable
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
              {product.category_name || 'Uncategorized'}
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
            label={`View ${product.name} in marketplace`}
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
                    {product.crop_stage || product.stage || 'Crop Stage Active'}
                  </span>
                </span>
              }
            />
          </div>
        )}

        {/* Pricing + Stock */}
        <div className="mt-[var(--space-3)] grid grid-cols-2 gap-2 border-y border-outline-variant py-3">
          <div>
            <p className="type-caption text-on-surface-variant">Unit Price</p>
            <p className="mt-0.5 type-subtitle text-on-surface tabular-nums">
              {formatCurrencyINR(product.price, { maximumFractionDigits: 2 })}
              <span className="ml-1 type-caption font-normal text-on-surface-variant">
                / {product.unit}
              </span>
            </p>
          </div>

          <div className="text-right">
            <p className="type-caption text-on-surface-variant">In Stock</p>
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
              {product.stock_quantity} {product.unit}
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
                Out of Stock
              </Badge>
            )}
            {isLowStock && !isOutOfStock && (
              <Badge variant="warning" size="sm">
                Low Stock
              </Badge>
            )}
            {product.reservation_count > 0 && (
              <Badge variant="info" size="sm">
                {product.reservation_count} pre-booking{product.reservation_count > 1 ? 's' : ''}
              </Badge>
            )}
            {product.harvest_lot_code && (
              <Badge variant="neutral" size="sm">
                Lot {product.harvest_lot_code}
              </Badge>
            )}
            {product.shelf_life_days ? (
              <Badge variant="neutral" size="sm">
                {product.shelf_life_days}d shelf life
              </Badge>
            ) : null}
          </div>
        )}

        {/* Controls Footer */}
        <div className="mt-auto pt-[var(--space-4)] space-y-2.5">
          <div className="flex items-center justify-between rounded-[var(--radius-md)] bg-surface-container-low px-3 py-2">
            <span className="type-label-small text-on-surface-variant">Marketplace Status</span>
            <Switch
              size="responsive"
              checked={product.is_available}
              onChange={() => onToggleAvailability(product)}
              disabled={isUpdating}
              aria-label={`Toggle marketplace availability for ${product.name}`}
              label={
                <span className={product.is_available ? 'text-primary' : 'text-on-surface-variant'}>
                  {product.is_available ? 'Live' : 'Hidden'}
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
                Restock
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
              Quick Edit
            </Button>

            <Link
              to={`/dashboard/products/${product.slug}/edit`}
              className="relative inline-flex min-h-[var(--size-control-sm-h)] items-center justify-center gap-1.5 rounded-[var(--radius-button)] border border-outline-variant bg-surface px-[var(--space-3)] py-1.5 type-label-medium text-on-surface hover:bg-surface-container transition-standard whitespace-nowrap state focus-ring touch-target"
              title="Open full product editor"
            >
              <AppIcon name="edit" size="sm" />
              <span>Edit</span>
            </Link>

            {onDuplicate && (
              <IconButton
                icon="layers"
                size="responsive"
                label={`Duplicate ${product.name}`}
                variant="standard"
                disabled={isUpdating}
                onClick={() => onDuplicate(product)}
              />
            )}

            {onViewHistory && (
              <IconButton
                icon="clock"
                size="responsive"
                label={`Inventory history for ${product.name}`}
                variant="standard"
                onClick={() => onViewHistory(product)}
              />
            )}

            {product.active_crop_growth_id && onOpenStageUpdate ? (
              <IconButton
                icon="refresh"
                size="responsive"
                label={`Update crop stage for ${product.name}`}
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
                title="View crop growth timeline"
                label={`Open crop timeline for ${product.name}`}
              />
            )}

            <IconButton
              icon="trash"
              size="responsive"
              label={`Delete ${product.name}`}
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
