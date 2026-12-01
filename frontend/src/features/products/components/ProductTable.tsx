import React from 'react';
import { Link } from 'react-router-dom';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { Badge, Switch, Icon } from '@/components/ui';
import { ProductStatusBadge } from './ProductStatusBadge';
import type { Product } from '@/types';

interface ProductTableProps {
  products: Product[];
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onToggleAvailability: (product: Product) => void;
  onOpenStageUpdate: (cropGrowthId: number) => void;
  deletingId: string | null;
  togglingId: string | null;
}

export const ProductTable: React.FC<ProductTableProps> = ({
  products,
  onEdit,
  onDelete,
  onToggleAvailability,
  onOpenStageUpdate,
  deletingId,
  togglingId,
}) => {
  const fmtCurrency = (n: string | number) => {
    const val = typeof n === 'string' ? parseFloat(n) : n;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(isNaN(val) ? 0 : val);
  };

  return (
    <div className="bg-surface rounded-[var(--radius-card)] border border-outline-variant overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-outline-variant bg-surface-container">
              <TableHead className="[font:var(--type-label-large)] text-on-surface py-3.5 pl-6">Produce Item</TableHead>
              <TableHead className="[font:var(--type-label-large)] text-on-surface py-3.5">Unit Price</TableHead>
              <TableHead className="[font:var(--type-label-large)] text-on-surface py-3.5">Inventory Stock</TableHead>
              <TableHead className="[font:var(--type-label-large)] text-on-surface py-3.5">Market Stage</TableHead>
              <TableHead className="[font:var(--type-label-large)] text-on-surface py-3.5">Performance</TableHead>
              <TableHead className="[font:var(--type-label-large)] text-on-surface py-3.5 text-center">Live Status</TableHead>
              <TableHead className="[font:var(--type-label-large)] text-on-surface py-3.5 pr-6 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => {
              const primaryImage =
                product.images?.find((img) => img.is_primary)?.image ?? product.images?.[0]?.image;

              const avgRating =
                product.reviews && product.reviews.length > 0
                  ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length
                  : null;

              const isLowStock = product.stock_quantity > 0 && product.stock_quantity <= 10;
              const isOutOfStock = product.stock_quantity === 0;
              const isToggling = togglingId === product.slug;
              const isDeleting = deletingId === product.slug;

              return (
                <TableRow
                  key={product.id}
                  className="border-outline-variant hover:bg-surface-variant/40 transition-colors group"
                >
                  {/* Item Details */}
                  <TableCell className="py-4 pl-6">
                    <div className="flex items-center gap-3.5 min-w-[240px]">
                      <div className="h-12 w-12 shrink-0 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center">
                        {primaryImage ? (
                          <img
                            src={primaryImage}
                            alt={product.name}
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <Icon name="inventory_2" size="md" className="text-on-surface-variant" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="[font:var(--type-title-small)] text-on-surface flex items-center gap-2 mb-0.5">
                          <Link
                            to={`/marketplace/${product.slug}`}
                            className="hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
                            title={product.name}
                          >
                            {product.name}
                          </Link>
                          {product.is_organic && (
                            <Badge variant="success" size="sm" autoIcon={false}>
                              Organic
                            </Badge>
                          )}
                        </div>
                        <div className="text-[length:var(--type-label-small)] font-medium uppercase tracking-wider text-on-surface-variant flex items-center gap-2">
                          <span>{product.category_name || 'Produce'}</span>
                          <span className="text-on-surface-variant/80 font-mono lowercase">#{product.slug.slice(0, 8)}</span>
                        </div>
                      </div>
                    </div>
                  </TableCell>

                  {/* Unit Price */}
                  <TableCell className="py-4 whitespace-nowrap tabular-nums">
                    <div className="flex flex-col">
                      <span className="[font:var(--type-title-small)] text-on-surface">
                        {fmtCurrency(product.price)}
                        <span className="[font:var(--type-body-small)] text-on-surface-variant">
                          /{product.unit}
                        </span>
                      </span>
                      <span className="text-[length:var(--type-label-small)] text-on-surface-variant">
                        Min: {product.minimum_order} {product.unit}
                      </span>
                    </div>
                  </TableCell>

                  {/* Inventory Stock */}
                  <TableCell className="py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        {isOutOfStock ? (
                          <Badge variant="failed" size="sm" className="font-medium">
                            Out of Stock
                          </Badge>
                        ) : isLowStock ? (
                          <Badge variant="pending" size="sm" className="font-medium">
                            Low ({product.stock_quantity} {product.unit})
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm" className="font-medium" icon={null}>
                            {product.stock_quantity} {product.unit}
                          </Badge>
                        )}
                      </div>
                      {product.reserved_quantity > 0 && (
                        <span className="text-[length:var(--type-label-small)] text-primary font-medium tabular-nums">
                          Reserved: {product.reserved_quantity} {product.unit}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  {/* Market Stage */}
                  <TableCell className="py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      <ProductStatusBadge product={product} size="sm" />
                      {product.crop_stage && (
                        <span className="text-[length:var(--type-label-small)] font-medium text-on-surface-variant capitalize">
                          Growth: {product.crop_stage.toLowerCase()}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  {/* Performance */}
                  <TableCell className="py-4 whitespace-nowrap tabular-nums">
                    <div className="flex flex-col gap-1 [font:var(--type-body-small)] text-on-surface-variant">
                      <span className="flex items-center gap-1 font-medium">
                        <Icon name="visibility" size="sm" className="text-on-surface-variant" aria-hidden="true" /> {product.views} views
                      </span>
                      {avgRating ? (
                        <span className="flex items-center gap-1 text-warning font-medium">
                          <Icon name="star" filled size="sm" aria-hidden="true" />
                          {avgRating.toFixed(1)} ({product.reviews.length})
                        </span>
                      ) : (
                        <span className="text-on-surface-variant">No reviews</span>
                      )}
                    </div>
                  </TableCell>

                  {/* Live Status Switch */}
                  <TableCell className="py-4 text-center whitespace-nowrap">
                    <div className="inline-flex flex-col items-center gap-1">
                      <Switch
                        checked={product.is_available}
                        onChange={() => onToggleAvailability(product)}
                        disabled={isToggling}
                        aria-label={`Toggle availability for ${product.name}`}
                      />
                      <span className="text-[length:var(--type-label-small)] font-medium text-on-surface-variant">
                        {isToggling ? (
                          <Icon name="progress_activity" size="sm" className="animate-spin text-primary" />
                        ) : product.is_available ? (
                          <span className="text-success">Live</span>
                        ) : (
                          <span className="text-on-surface-variant">Hidden</span>
                        )}
                      </span>
                    </div>
                  </TableCell>

                  {/* Actions Bar */}
                  <TableCell className="py-4 pr-6 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-0.5">
                      {/* Quick Adjust Button */}
                      <button
                        type="button"
                        onClick={() => onEdit(product)}
                        className="h-9 w-9 inline-flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-primary-container/50 rounded-[var(--radius-full)] transition-colors state focus-ring touch-target cursor-pointer"
                        title="Quick Adjust Price & Stock"
                        aria-label={`Quick adjust price and stock for ${product.name}`}
                      >
                        <Icon name="edit" size="sm" aria-hidden="true" />
                      </button>

                      {/* Full Edit Listing */}
                      <Link
                        to={`/dashboard/products/${product.slug}/edit`}
                        className="h-9 w-9 inline-flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-primary-container/50 rounded-[var(--radius-full)] transition-colors state focus-ring touch-target"
                        title="Full Edit Listing Specifications"
                        aria-label={`Full edit listing specifications for ${product.name}`}
                      >
                        <Icon name="tune" size="sm" aria-hidden="true" />
                      </Link>

                      {/* Manage Crop Lifecycle */}
                      {product.active_crop_growth_id && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenStageUpdate(product.active_crop_growth_id!)}
                            className="h-9 w-9 inline-flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-primary-container/60 rounded-[var(--radius-full)] transition-colors state focus-ring touch-target cursor-pointer"
                            title="Update Crop Stage"
                            aria-label={`Update crop stage for ${product.name}`}
                          >
                            <Icon name="trending_up" size="sm" aria-hidden="true" />
                          </button>
                          <Link
                            to="/farmer/crops"
                            className="h-9 w-9 inline-flex items-center justify-center text-on-surface-variant hover:text-success hover:bg-success-container/60 rounded-[var(--radius-full)] transition-colors state focus-ring touch-target"
                            title="View Crop Timeline"
                            aria-label={`View crop timeline for ${product.name}`}
                          >
                            <Icon name="eco" size="sm" aria-hidden="true" />
                          </Link>
                        </>
                      )}

                      {/* Public Marketplace Link */}
                      <Link
                        to={`/marketplace/${product.slug}`}
                        className="h-9 w-9 inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-variant/60 rounded-[var(--radius-full)] transition-colors state focus-ring touch-target"
                        title="View Public Marketplace Listing"
                        aria-label={`View public marketplace listing for ${product.name}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Icon name="north_east" size="sm" aria-hidden="true" />
                      </Link>

                      {/* Delete Button */}
                      <button
                        type="button"
                        onClick={() => onDelete(product)}
                        disabled={isDeleting}
                        className="h-9 w-9 inline-flex items-center justify-center text-error hover:bg-error-container/60 rounded-[var(--radius-full)] transition-colors state focus-ring touch-target cursor-pointer"
                        title="Delete product listing"
                        aria-label={`Delete ${product.name} listing`}
                      >
                        {isDeleting ? (
                          <Icon name="progress_activity" size="sm" className="animate-spin" role="status" aria-label="Deleting listing" />
                        ) : (
                          <Icon name="delete" size="sm" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default ProductTable;
