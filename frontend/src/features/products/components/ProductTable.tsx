import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/types';
import {
  AppIcon,
  Badge,
  Button,
  DataTable,
  IconButton,
  IconLink,
  Switch,
  type ColumnDef,
  type PaginationConfig,
} from '@/components/ui';
import { cn, formatCurrencyINR, resolveMediaUrl } from '@/lib/utils';
import { getPrimaryProductImage, isLowStockProduct } from '../utils/inventoryHelpers';
import { ProductStatusBadge } from './ProductStatusBadge';

export interface ProductTableProps {
  products: Product[];
  isLoading?: boolean;
  updatingId: number | null;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onToggleAvailability: (product: Product) => void;
  onOpenStageUpdate?: (cropGrowthId: number) => void;
  onQuickRestock?: (product: Product) => void;
  onDuplicate?: (product: Product) => void;
  onViewHistory?: (product: Product) => void;
  pagination?: PaginationConfig;
  emptyState?: {
    title?: string;
    description?: string;
    action?: React.ReactNode;
  };
}

const ProductThumbnail: React.FC<{ product: Product; sizeClass?: string }> = ({
  product,
  sizeClass = 'h-12 w-12',
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const primaryImage = getPrimaryProductImage(product);
  const imageUrl = primaryImage ? resolveMediaUrl(primaryImage.image) : null;
  const showImage = Boolean(imageUrl && failedSrc !== imageUrl);

  return (
    <div
      className={cn(
        'shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-outline-variant bg-surface-container flex items-center justify-center',
        sizeClass
      )}
    >
      {showImage && imageUrl ? (
        <img
          src={imageUrl}
          alt={product.name}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(imageUrl)}
        />
      ) : (
        <AppIcon name="leaf" size="sm" className="text-on-surface-variant" />
      )}
    </div>
  );
};

export const ProductTable: React.FC<ProductTableProps> = ({
  products,
  isLoading = false,
  updatingId,
  onEdit,
  onDelete,
  onToggleAvailability,
  onOpenStageUpdate,
  onQuickRestock,
  onDuplicate,
  onViewHistory,
  pagination,
  emptyState,
}) => {
  const columns: ColumnDef<Product>[] = [
    {
      key: 'product',
      header: 'Produce Listing',
      render: (product) => (
        <div className="flex items-center gap-[var(--space-3)] min-w-0 max-w-xs">
          <ProductThumbnail product={product} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                to={`/marketplace/${product.slug}`}
                className="truncate type-label text-on-surface hover:text-primary transition-standard"
                title={product.name}
              >
                {product.name}
              </Link>
              {product.is_organic && (
                <Badge variant="brand" size="sm">
                  Organic
                </Badge>
              )}
            </div>
            <p className="mt-0.5 truncate type-caption text-on-surface-variant">
              {product.category_name || 'Uncategorized'}
              {product.crop_stage || product.stage
                ? ` · ${product.crop_stage || product.stage}`
                : ''}
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{product.views} views</span>
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (product) => (
        <div className="tabular-nums">
          <p className="type-label text-on-surface">
            {formatCurrencyINR(product.price, { maximumFractionDigits: 2 })}
          </p>
          <p className="type-caption text-on-surface-variant">per {product.unit}</p>
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock & Order',
      render: (product) => {
        const isOut = product.stock_quantity === 0;
        const isLow = isLowStockProduct(product);
        return (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'type-label tabular-nums',
                  isOut ? 'text-error' : isLow ? 'text-warning' : 'text-on-surface'
                )}
              >
                {product.stock_quantity} {product.unit}
              </span>
              {isOut && (
                <Badge variant="danger" size="sm">
                  Empty
                </Badge>
              )}
              {isLow && !isOut && (
                <Badge variant="warning" size="sm">
                  Low
                </Badge>
              )}
            </div>
            <p className="type-caption text-on-surface-variant tabular-nums">
              Min {product.minimum_order} {product.unit}
              {product.reserved_quantity > 0
                ? ` · ${product.reserved_quantity} reserved`
                : ''}
              {product.harvest_lot_code ? ` · Lot ${product.harvest_lot_code}` : ''}
            </p>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status & Visibility',
      render: (product) => (
        <div className="flex flex-col items-start gap-1.5 min-[840px]:gap-2">
          <ProductStatusBadge product={product} size="sm" />
          <Switch
            size="responsive"
            checked={product.is_available}
            onChange={() => onToggleAvailability(product)}
            disabled={updatingId === product.id}
            aria-label={`Toggle marketplace availability for ${product.name}`}
            label={
              <span
                className={cn(
                  'type-caption',
                  product.is_available ? 'text-primary' : 'text-on-surface-variant'
                )}
              >
                {product.is_available ? 'Live' : 'Hidden'}
              </span>
            }
          />
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (product) => (
        <div className="inline-flex items-center justify-end gap-1 min-[840px]:gap-0.5 min-[1536px]:gap-1">
          {onQuickRestock && (
            <IconButton
              icon="plus-circle"
              size="responsive"
              label={`Quick restock ${product.name}`}
              variant="tonal"
              onClick={() => onQuickRestock(product)}
            />
          )}

          <IconButton
            icon="sliders"
            size="responsive"
            label={`Quick edit ${product.name}`}
            variant={onQuickRestock ? 'standard' : 'tonal'}
            onClick={() => onEdit(product)}
          />

          <IconLink
            to={`/dashboard/products/${product.slug}/edit`}
            icon="edit"
            size="responsive"
            variant="standard"
            className="hover:bg-surface-container"
            title={`Full edit ${product.name}`}
            label={`Full edit ${product.name}`}
          />

          {onDuplicate && (
            <IconButton
              icon="layers"
              size="responsive"
              label={`Duplicate ${product.name}`}
              variant="standard"
              disabled={updatingId === product.id}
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
              label={`Update growth stage for ${product.name}`}
              variant="standard"
              onClick={() => onOpenStageUpdate(product.active_crop_growth_id!)}
            />
          ) : (
            <IconLink
              to="/farmer/crops"
              icon="leaf"
              size="responsive"
              variant="standard"
              className="hover:bg-surface-container hover:text-primary"
              title="Open crop timeline"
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
      ),
    },
  ];

  const renderMobileRow = (product: Product) => {
    const isOut = product.stock_quantity === 0;
    const isLow = isLowStockProduct(product);

    return (
      <div className="space-y-3 p-[var(--space-4)]">
        <div className="flex items-start gap-[var(--space-3)]">
          <ProductThumbnail product={product} sizeClass="h-14 w-14" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  to={`/marketplace/${product.slug}`}
                  className="block truncate type-subtitle text-on-surface hover:text-primary"
                >
                  {product.name}
                </Link>
                <p className="type-caption text-on-surface-variant truncate">
                  {product.category_name || 'Uncategorized'}
                </p>
              </div>
              <ProductStatusBadge product={product} size="sm" />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="type-label text-on-surface tabular-nums">
                {formatCurrencyINR(product.price, { maximumFractionDigits: 2 })} / {product.unit}
              </span>
              <span
                className={cn(
                  'type-label-small tabular-nums',
                  isOut ? 'text-error' : isLow ? 'text-warning' : 'text-on-surface-variant'
                )}
              >
                {product.stock_quantity} {product.unit} left
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-outline-variant pt-2.5">
          <Switch
            size="responsive"
            checked={product.is_available}
            onChange={() => onToggleAvailability(product)}
            disabled={updatingId === product.id}
            aria-label={`Toggle marketplace availability for ${product.name}`}
            label={
              <span className="type-caption text-on-surface-variant">
                {product.is_available ? 'Live' : 'Hidden'}
              </span>
            }
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {onQuickRestock && (
              <IconButton
                icon="plus-circle"
                size="responsive"
                label={`Quick restock ${product.name}`}
                variant="tonal"
                onClick={() => onQuickRestock(product)}
              />
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onEdit(product)}
              leftIcon={<AppIcon name="sliders" size="xs" />}
            >
              Quick Edit
            </Button>
            <Link
              to={`/dashboard/products/${product.slug}/edit`}
              className="relative inline-flex min-h-[var(--size-control-sm-h)] items-center justify-center rounded-[var(--radius-button)] border border-outline-variant bg-surface px-[var(--space-3)] py-1.5 type-label-medium text-on-surface hover:bg-surface-container transition-standard whitespace-nowrap state focus-ring touch-target"
            >
              Edit
            </Link>
            {onDuplicate && (
              <IconButton
                icon="layers"
                size="responsive"
                label={`Duplicate ${product.name}`}
                variant="standard"
                disabled={updatingId === product.id}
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
    );
  };

  return (
    <DataTable
      columns={columns}
      data={products}
      isLoading={isLoading}
      skeletonRows={6}
      pagination={pagination}
      renderMobileRow={renderMobileRow}
      emptyState={emptyState}
    />
  );
};
