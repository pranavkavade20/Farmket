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
import { useI18n } from '@/i18n/I18nContext';
import { getCropStageLabel, getUnitLabel } from '@/i18n/labels';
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
  const { t, locale } = useI18n();
  const columns: ColumnDef<Product>[] = [
    {
      key: 'product',
      header: t('inventory.colProduce', 'Produce Listing'),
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
                  {t('marketplace.organic', 'Organic')}
                </Badge>
              )}
            </div>
            <p className="mt-0.5 truncate type-caption text-on-surface-variant">
              {product.category_name || t('inventory.uncategorized', 'Uncategorized')}
              {product.crop_stage || product.stage
                ? ` · ${getCropStageLabel(t, product.crop_stage || product.stage)}`
                : ''}
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">
                {t('inventory.viewsCount', { count: product.views })}
              </span>
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: t('inventory.colPrice', 'Price'),
      render: (product) => (
        <div className="tabular-nums">
          <p className="type-label text-on-surface">
            {formatCurrencyINR(product.price, { maximumFractionDigits: 2, locale })}
          </p>
          <p className="type-caption text-on-surface-variant">
            {t('inventory.perUnit', { unit: getUnitLabel(t, product.unit) })}
          </p>
        </div>
      ),
    },
    {
      key: 'stock',
      header: t('inventory.colStockOrder', 'Stock & Order'),
      render: (product) => {
        const isOut = product.stock_quantity === 0;
        const isLow = isLowStockProduct(product);
        const unitLabel = getUnitLabel(t, product.unit);
        return (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'type-label tabular-nums',
                  isOut ? 'text-error' : isLow ? 'text-warning' : 'text-on-surface'
                )}
              >
                {product.stock_quantity} {unitLabel}
              </span>
              {isOut && (
                <Badge variant="danger" size="sm">
                  {t('inventory.badgeEmpty', 'Empty')}
                </Badge>
              )}
              {isLow && !isOut && (
                <Badge variant="warning" size="sm">
                  {t('inventory.badgeLow', 'Low')}
                </Badge>
              )}
            </div>
            <p className="type-caption text-on-surface-variant tabular-nums">
              {t('inventory.minQty', { qty: product.minimum_order, unit: unitLabel })}
              {product.reserved_quantity > 0
                ? t('inventory.reservedSuffix', { qty: product.reserved_quantity })
                : ''}
              {product.harvest_lot_code
                ? t('inventory.lotSuffix', { code: product.harvest_lot_code })
                : ''}
            </p>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: t('inventory.colStatusVisibility', 'Status & Visibility'),
      render: (product) => (
        <div className="flex flex-col items-start gap-1.5 min-[840px]:gap-2">
          <ProductStatusBadge product={product} size="sm" />
          <Switch
            size="responsive"
            checked={product.is_available}
            onChange={() => onToggleAvailability(product)}
            disabled={updatingId === product.id}
            aria-label={t('inventory.toggleAvailAria', { name: product.name })}
            label={
              <span
                className={cn(
                  'type-caption',
                  product.is_available ? 'text-primary' : 'text-on-surface-variant'
                )}
              >
                {product.is_available
                  ? t('inventory.kpiLive', 'Live')
                  : t('inventory.filterHidden', 'Hidden')}
              </span>
            }
          />
        </div>
      ),
    },
    {
      key: 'actions',
      header: t('inventory.colActions', 'Actions'),
      align: 'right',
      render: (product) => (
        <div className="inline-flex items-center justify-end gap-1 min-[840px]:gap-0.5 min-[1536px]:gap-1">
          {onQuickRestock && (
            <IconButton
              icon="plus-circle"
              size="responsive"
              label={t('inventory.quickRestockAria', { name: product.name })}
              variant="tonal"
              onClick={() => onQuickRestock(product)}
            />
          )}

          <IconButton
            icon="sliders"
            size="responsive"
            label={t('inventory.quickEditAria', { name: product.name })}
            variant={onQuickRestock ? 'standard' : 'tonal'}
            onClick={() => onEdit(product)}
          />

          <IconLink
            to={`/dashboard/products/${product.slug}/edit`}
            icon="edit"
            size="responsive"
            variant="standard"
            className="hover:bg-surface-container"
            title={t('inventory.fullEditAria', { name: product.name })}
            label={t('inventory.fullEditAria', { name: product.name })}
          />

          {onDuplicate && (
            <IconButton
              icon="layers"
              size="responsive"
              label={t('inventory.duplicateAria', { name: product.name })}
              variant="standard"
              disabled={updatingId === product.id}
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
      ),
    },
  ];

  const renderMobileRow = (product: Product) => {
    const isOut = product.stock_quantity === 0;
    const isLow = isLowStockProduct(product);
    const unitLabel = getUnitLabel(t, product.unit);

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
                  {product.category_name || t('inventory.uncategorized', 'Uncategorized')}
                </p>
              </div>
              <ProductStatusBadge product={product} size="sm" />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="type-label text-on-surface tabular-nums">
                {formatCurrencyINR(product.price, { maximumFractionDigits: 2, locale })} / {unitLabel}
              </span>
              <span
                className={cn(
                  'type-label-small tabular-nums',
                  isOut ? 'text-error' : isLow ? 'text-warning' : 'text-on-surface-variant'
                )}
              >
                {t('inventory.stockLeft', { qty: product.stock_quantity, unit: unitLabel })}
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
            aria-label={t('inventory.toggleAvailAria', { name: product.name })}
            label={
              <span className="type-caption text-on-surface-variant">
                {product.is_available
                  ? t('inventory.kpiLive', 'Live')
                  : t('inventory.filterHidden', 'Hidden')}
              </span>
            }
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {onQuickRestock && (
              <IconButton
                icon="plus-circle"
                size="responsive"
                label={t('inventory.quickRestockAria', { name: product.name })}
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
              {t('inventory.quickEditBtn', 'Quick Edit')}
            </Button>
            <Link
              to={`/dashboard/products/${product.slug}/edit`}
              className="relative inline-flex min-h-[var(--size-control-sm-h)] items-center justify-center rounded-[var(--radius-button)] border border-outline-variant bg-surface px-[var(--space-3)] py-1.5 type-label-medium text-on-surface hover:bg-surface-container transition-standard whitespace-nowrap state focus-ring touch-target"
            >
              {t('common.edit', 'Edit')}
            </Link>
            {onDuplicate && (
              <IconButton
                icon="layers"
                size="responsive"
                label={t('inventory.duplicateAria', { name: product.name })}
                variant="standard"
                disabled={updatingId === product.id}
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
