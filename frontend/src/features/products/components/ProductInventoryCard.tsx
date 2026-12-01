import React from 'react';
import { Link } from 'react-router-dom';
import { Badge, Switch, Icon } from '@/components/ui';
import { ProductStatusBadge } from './ProductStatusBadge';
import type { Product } from '@/types';
import { motion, useReducedMotion } from 'framer-motion';

interface ProductInventoryCardProps {
  product: Product;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onToggleAvailability: (product: Product) => void;
  onOpenStageUpdate: (cropGrowthId: number) => void;
  isToggling?: boolean;
}

export const ProductInventoryCard: React.FC<ProductInventoryCardProps> = ({
  product,
  onEdit,
  onDelete,
  onToggleAvailability,
  onOpenStageUpdate,
  isToggling = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const primaryImage =
    product.images?.find((img) => img.is_primary)?.image ?? product.images?.[0]?.image;

  const avgRating =
    product.reviews && product.reviews.length > 0
      ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length
      : null;

  const fmtCurrency = (n: string | number) => {
    const val = typeof n === 'string' ? parseFloat(n) : n;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(isNaN(val) ? 0 : val);
  };

  const isLowStock = product.stock_quantity > 0 && product.stock_quantity <= 10;
  const isOutOfStock = product.stock_quantity === 0;

  return (
    <motion.div
      layout={!prefersReducedMotion}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.95 }}
      className="group flex flex-col rounded-[var(--radius-card)] bg-surface border border-outline-variant hover:border-primary/40 hover:shadow-e1 transition-colors overflow-hidden h-full"
    >
      {/* 4:3 Image Container with Badges */}
      <div className="relative aspect-[4/3] w-full bg-surface-container border-b border-outline-variant overflow-hidden">
        {primaryImage ? (
          <img
            src={primaryImage}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center text-on-surface-variant gap-2">
            <Icon name="inventory_2" size="md" className="h-8 w-8" aria-hidden="true" />
            <span className="[font:var(--type-body-small)]">No media attached</span>
          </div>
        )}

        {/* Top-Left Floating Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {product.is_organic && (
            <Badge variant="success" size="sm">
              Organic
            </Badge>
          )}
          {product.market_state && (
            <ProductStatusBadge product={product} size="sm" />
          )}
        </div>

        {/* Top-Right Stock Alert Badge */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
          {isOutOfStock ? (
            <Badge variant="failed" size="sm">
              Out of Stock
            </Badge>
          ) : isLowStock ? (
            <Badge variant="pending" size="sm">
              Low: {product.stock_quantity} {product.unit}
            </Badge>
          ) : (
            <Badge variant="outline" size="sm" className="bg-surface/95 font-mono">
              {product.stock_quantity} {product.unit} left
            </Badge>
          )}
        </div>

        {/* Pre-Booking Tag Indicator */}
        {product.is_prebookable && (
          <div className="absolute bottom-3 left-3 z-10">
            <Badge variant="submitted" size="sm">
              Pre-Booking Active ({product.reservation_count || 0})
            </Badge>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 flex flex-1 flex-col">
        {/* Category & SKU */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[length:var(--type-label-small)] font-medium uppercase tracking-wider text-on-surface-variant truncate">
            {product.category_name || 'Produce'}
          </span>
          <span className="text-[length:var(--type-label-small)] font-mono text-on-surface-variant/80">
            #{product.slug.slice(0, 8)}
          </span>
        </div>

        {/* Title */}
        <h3 className="[font:var(--type-title-medium)] text-on-surface mb-2 truncate group-hover:text-primary transition-colors">
          <Link
            to={`/marketplace/${product.slug}`}
            title={product.name}
            className="focus-ring rounded-[var(--radius-xs)]"
          >
            {product.name}
          </Link>
        </h3>

        {/* Pricing & Stock Summary */}
        <div className="flex items-baseline justify-between mb-3 pb-3 border-b border-outline-variant">
          <div className="flex items-baseline gap-1">
            <span className="text-[length:var(--type-title-large)] font-bold tabular-nums text-on-surface">
              {fmtCurrency(product.price)}
            </span>
            <span className="[font:var(--type-body-small)] text-on-surface-variant">
              /{product.unit}
            </span>
          </div>

          <div className="text-right">
            <span className="[font:var(--type-body-small)] text-on-surface-variant">
              Min:{' '}
              <strong className="text-on-surface font-medium tabular-nums">
                {product.minimum_order} {product.unit}
              </strong>
            </span>
          </div>
        </div>

        {/* Engagement Stats & Crop Integration */}
        <div className="flex items-center justify-between [font:var(--type-body-small)] text-on-surface-variant mb-4">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 font-medium tabular-nums" title="Public Views">
              <Icon name="visibility" size="sm" className="text-on-surface-variant" aria-hidden="true" />{' '}
              {product.views}
            </span>
            {avgRating ? (
              <span className="flex items-center gap-1 font-medium text-warning tabular-nums">
                <Icon name="star" filled size="sm" aria-hidden="true" />
                {avgRating.toFixed(1)}
              </span>
            ) : (
              <span className="text-on-surface-variant">No reviews yet</span>
            )}
          </div>

          {product.active_crop_growth_id && (
            <button
              type="button"
              onClick={() => onOpenStageUpdate(product.active_crop_growth_id!)}
              className="inline-flex items-center gap-1 [font:var(--type-label-medium)] text-primary hover:underline state focus-ring rounded-[var(--radius-xs)] px-1.5 py-0.5 cursor-pointer"
              title="Update Crop Growth Stage"
              aria-label={`Update crop growth stage for ${product.name}`}
            >
              <Icon name="trending_up" size="sm" aria-hidden="true" /> Stage
            </button>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-auto pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
          {/* Availability Switch */}
          <div className="flex items-center gap-2">
            <Switch
              checked={product.is_available}
              onChange={() => onToggleAvailability(product)}
              disabled={isToggling}
              aria-label={`Toggle availability for ${product.name}`}
            />
            <span className="[font:var(--type-label-medium)] text-on-surface-variant">
              {isToggling ? (
                <Icon name="progress_activity" size="sm" className="animate-spin text-primary" />
              ) : product.is_available ? (
                <span className="text-success font-medium">Live</span>
              ) : (
                <span className="text-on-surface-variant">Hidden</span>
              )}
            </span>
          </div>

          {/* Quick Action Button Group */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] text-on-surface-variant hover:text-primary hover:bg-primary-container/50 transition-colors state focus-ring touch-target cursor-pointer"
              title="Quick Adjust Pricing & Stock"
              aria-label={`Quick edit ${product.name}`}
            >
              <Icon name="edit" size="sm" aria-hidden="true" />
            </button>

            <Link
              to={`/dashboard/products/${product.slug}/edit`}
              className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] text-on-surface-variant hover:text-primary hover:bg-primary-container/50 transition-colors state focus-ring touch-target"
              title="Full Edit Listing Specifications"
              aria-label={`Full edit ${product.name}`}
            >
              <Icon name="tune" size="sm" aria-hidden="true" />
            </Link>

            {product.active_crop_growth_id ? (
              <Link
                to="/farmer/crops"
                className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] text-on-surface-variant hover:text-success hover:bg-success-container/60 transition-colors state focus-ring touch-target"
                title="Manage Crop Lifecycle"
                aria-label={`Manage crop lifecycle for ${product.name}`}
              >
                <Icon name="eco" size="sm" aria-hidden="true" />
              </Link>
            ) : null}

            <Link
              to={`/marketplace/${product.slug}`}
              className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] text-on-surface-variant hover:text-on-surface hover:bg-surface-variant/60 transition-colors state focus-ring touch-target"
              title="Preview on Public Marketplace"
              aria-label={`Preview ${product.name} on marketplace`}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="north_east" size="sm" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => onDelete(product)}
              className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-full)] text-error hover:bg-error-container/60 transition-colors state focus-ring touch-target cursor-pointer"
              title="Delete produce listing"
              aria-label={`Delete listing for ${product.name}`}
            >
              <Icon name="delete" size="sm" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default ProductInventoryCard;

