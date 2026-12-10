import React from 'react';
import { Link } from 'react-router-dom';
import { AppIcon, Button, ProgressBar } from '@/components/ui';
import type { Product, User } from '@/types';
import type { CropGrowth } from '@/types/crops';
import CropTimeline from '@/features/products/components/CropTimeline';
import { HarvestCountdown } from '@/features/products/components/HarvestCountdown';
import { DemandMeter } from '@/features/products/components/DemandMeter';
import { cn } from '@/lib/utils/cn';
import { formatDate, formatNumber } from '@/lib/utils/format';

export interface ProductPurchasePanelProps {
  product: Product;
  growthDetails: CropGrowth | null;
  user: User | null;
  formattedPrice: string;
  avgRating: string | null;
  reviewsCount: number;
  quantity: number;
  onDecreaseQuantity: () => void;
  onIncreaseQuantity: () => void;
  isFollowing: boolean;
  onAddToCart: () => void;
  onOpenReservation: () => void;
  onOpenWaitlist: () => void;
  onToggleFollow: () => void;
  onMessageFarmer: () => void;
  onNavigateLogin: () => void;
}

export const ProductPurchasePanel: React.FC<ProductPurchasePanelProps> = ({
  product,
  growthDetails,
  user,
  formattedPrice,
  avgRating,
  reviewsCount,
  quantity,
  onDecreaseQuantity,
  onIncreaseQuantity,
  isFollowing,
  onAddToCart,
  onOpenReservation,
  onOpenWaitlist,
  onToggleFollow,
  onMessageFarmer,
  onNavigateLogin,
}) => {
  const minOrder = Math.max(1, product.minimum_order || 1);
  const isAvailableNow = product.is_available && product.in_stock;
  const maxAvailable = isAvailableNow
    ? product.stock_quantity || 0
    : product.available_quantity || 0;
  const cropStage = product.crop_stage ?? product.stage ?? null;
  const cropProgress = product.progress_percentage ?? product.progress ?? 0;
  const canAdjustQuantity =
    ['AVAILABLE_NOW', 'LOW_STOCK'].includes(product.market_state) &&
    user?.user_type !== 'farmer' &&
    user?.user_type !== 'admin';

  const renderPrimaryCTA = () => {
    if (!user) {
      return (
        <Button
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          onClick={onNavigateLogin}
        >
          Sign In to Buy
        </Button>
      );
    }

    if (user.user_type === 'farmer' || user.user_type === 'admin') {
      return (
        <Button type="button" variant="outline" size="lg" fullWidth disabled>
          {user.user_type === 'farmer' ? 'Farmers Cannot Buy' : 'Admins Cannot Buy'}
        </Button>
      );
    }

    switch (product.market_state) {
      case 'AVAILABLE_NOW':
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<AppIcon name="cart" size="sm" />}
            onClick={onAddToCart}
          >
            Buy Now
          </Button>
        );
      case 'LOW_STOCK':
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<AppIcon name="cart" size="sm" />}
            onClick={onAddToCart}
          >
            Buy Now (Low Stock)
          </Button>
        );
      case 'READY_FOR_PREBOOKING':
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<AppIcon name="calendar" size="sm" />}
            onClick={onOpenReservation}
          >
            Reserve Harvest
          </Button>
        );
      case 'READY_TO_HARVEST':
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<AppIcon name="calendar" size="sm" />}
            onClick={onOpenReservation}
          >
            Priority Harvest Reservation
          </Button>
        );
      case 'SOLD_OUT':
        return (
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            onClick={onOpenWaitlist}
          >
            Join Waiting List
          </Button>
        );
      default:
        return (
          <Button type="button" variant="outline" size="lg" fullWidth disabled>
            Unavailable
          </Button>
        );
    }
  };

  return (
    <div className="flex flex-col justify-start min-w-0">
      <div className="mb-[var(--space-6)]">
        <span className="type-caption font-medium uppercase tracking-wider text-primary mb-[var(--space-2)] inline-block">
          {product.category_name || 'Farm Produce'}
        </span>

        <h1 className="type-headline min-[600px]:type-display text-on-surface mb-[var(--space-3)] m-0">
          {product.name}
        </h1>

        {/* Ratings & Clickable Grower Storefront Attribution */}
        <div className="flex flex-wrap items-center gap-[var(--space-2)] mb-[var(--space-5)]">
          {avgRating ? (
            <div className="inline-flex items-center gap-[var(--space-1)] bg-warning-container text-on-warning-container border border-warning/20 px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] type-label tabular-nums">
              <AppIcon name="star" filled size="sm" className="text-warning" />
              <span>
                {avgRating} ({formatNumber(reviewsCount, 0)} review
                {reviewsCount !== 1 ? 's' : ''})
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-[var(--space-1)] bg-primary-container text-on-primary-container border border-primary/20 px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] type-label">
              <AppIcon name="leaf" size="sm" />
              <span>Fresh Harvest</span>
            </div>
          )}

          {product.farmer ? (
            <Link
              to={`/farmers/${product.farmer}`}
              className="state focus-ring inline-flex items-center gap-[var(--space-1)] text-on-surface hover:text-primary type-label bg-surface-container border border-outline-variant hover:border-outline px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] transition-colors"
              title={`Visit ${product.farmer_name || 'grower'}'s storefront`}
            >
              <AppIcon name="store" size="sm" className="text-primary shrink-0" />
              <span className="truncate max-w-[220px]">
                {product.farmer_name || 'Farmket Grower'}
              </span>
              <AppIcon name="arrow-up-right" size="sm" className="text-on-surface-variant shrink-0" />
            </Link>
          ) : (
            <div className="inline-flex items-center gap-[var(--space-1)] text-on-surface type-label bg-surface-container border border-outline-variant px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)]">
              <AppIcon name="store" size="sm" className="text-primary shrink-0" />
              <span>{product.farmer_name || 'Farmket Grower'}</span>
            </div>
          )}
        </div>

        {/* Pricing Section */}
        <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-2)] pb-[var(--space-5)] border-b border-outline-variant">
          <div className="flex items-baseline gap-[var(--space-2)]">
            <span className="type-display tabular-nums text-on-surface">
              {formattedPrice}
            </span>
            <span className="type-body-large text-on-surface-variant">
              / {product.unit}
            </span>
          </div>
          <div className="text-right">
            <span className="type-body text-on-surface-variant tabular-nums block">
              {isAvailableNow
                ? `${formatNumber(maxAvailable, 0)} ${product.unit} available`
                : product.is_prebookable
                  ? `${formatNumber(maxAvailable, 0)} ${product.unit} open to reserve`
                  : 'Currently out of stock'}
            </span>
            {minOrder > 1 && (
              <span className="type-caption text-on-surface-variant tabular-nums">
                Min. order: {formatNumber(minOrder, 0)} {product.unit}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Description & Harvest Date */}
      <div className="mb-[var(--space-6)] space-y-[var(--space-2)]">
        <h2 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider m-0">
          About This Harvest
        </h2>
        <p className="type-body-large text-on-surface-variant m-0 max-w-[75ch]">
          {product.description ||
            'Direct-from-grower agricultural produce listed with transparent per-unit pricing and live harvest status.'}
        </p>
        {product.harvest_date && (
          <p className="inline-flex items-center gap-[var(--space-1)] type-caption text-on-surface-variant tabular-nums m-0">
            <AppIcon name="calendar" size="sm" className="text-primary shrink-0" />
            <span>Harvest date: {formatDate(product.harvest_date)}</span>
          </p>
        )}
      </div>

      {/* Crop Growth & Pre-booking card if linked */}
      {product.market_state !== 'AVAILABLE_NOW' && product.active_crop_growth_id && (
        <div className="mb-[var(--space-6)] bg-surface-container rounded-[var(--radius-card)] p-[var(--space-5)] border border-outline-variant">
          <div className="flex flex-wrap justify-between items-start gap-[var(--space-3)] mb-[var(--space-4)]">
            <div>
              <h3 className="type-subtitle text-on-surface m-0">
                Crop Growth &amp; Pre-booking
              </h3>
              <p className="type-body text-on-surface-variant m-0">
                Current progress of this harvest lot
              </p>
            </div>
            {product.harvest_countdown > 0 && (
              <HarvestCountdown days={product.harvest_countdown} />
            )}
          </div>

          <ProgressBar
            value={cropProgress}
            label={
              <span className="capitalize">
                {cropStage
                  ? cropStage.replace(/_/g, ' ').toLowerCase()
                  : 'Growth Progress'}
              </span>
            }
            showValue
            ariaLabel={
              cropStage
                ? `${cropStage.replace(/_/g, ' ').toLowerCase()} progress`
                : 'Crop growth progress'
            }
            className="mb-[var(--space-4)]"
          />

          <div className="grid grid-cols-2 gap-[var(--space-3)] mb-[var(--space-4)]">
            <div className="bg-surface rounded-[var(--radius-card)] p-[var(--space-3)] border border-outline-variant">
              <p className="type-caption text-on-surface-variant font-medium uppercase mb-0.5 m-0">
                Reserved
              </p>
              <p className="type-subtitle tabular-nums text-on-surface m-0">
                {formatNumber(product.reserved_quantity, 0)} {product.unit}
              </p>
            </div>
            <div className="bg-surface rounded-[var(--radius-card)] p-[var(--space-3)] border border-outline-variant">
              <p className="type-caption text-on-surface-variant font-medium uppercase mb-0.5 m-0">
                Remaining
              </p>
              <p className="type-subtitle tabular-nums text-on-surface m-0">
                {formatNumber(maxAvailable, 0)} {product.unit}
              </p>
            </div>
          </div>

          {product.reservation_count > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] pt-[var(--space-3)] border-t border-outline-variant">
              <span className="type-caption font-medium text-on-surface-variant tabular-nums">
                {formatNumber(product.reservation_count, 0)} buyer
                {product.reservation_count !== 1 ? 's' : ''} reserved
              </span>
              <DemandMeter reservationCount={product.reservation_count} />
            </div>
          )}
        </div>
      )}

      {growthDetails && growthDetails.stage_history && (
        <div className="mb-[var(--space-6)] bg-surface rounded-[var(--radius-card)] p-[var(--space-5)] border border-outline-variant">
          <CropTimeline
            currentStage={cropStage}
            history={growthDetails.stage_history}
          />
        </div>
      )}

      {/* Action Row */}
      <div className="flex flex-col gap-[var(--space-3)] mt-auto">
        {canAdjustQuantity ? (
          <div className="flex items-center gap-[var(--space-3)]">
            {/* Quantity Stepper */}
            <div className="flex items-center bg-surface border border-outline rounded-[var(--radius-button)] h-[var(--size-search-h)] p-[var(--space-1)] shrink-0">
              <button
                type="button"
                onClick={onDecreaseQuantity}
                disabled={quantity <= minOrder}
                className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full bg-surface-container text-on-surface flex items-center justify-center state focus-ring cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Decrease quantity"
              >
                <AppIcon name="minus" size="sm" />
              </button>
              <span className="w-12 text-center type-label tabular-nums text-on-surface">
                {formatNumber(quantity, 0)}
              </span>
              <button
                type="button"
                onClick={onIncreaseQuantity}
                disabled={maxAvailable > 0 && quantity >= maxAvailable}
                className="relative h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full bg-surface-container text-on-surface flex items-center justify-center state focus-ring cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Increase quantity"
              >
                <AppIcon name="plus" size="sm" />
              </button>
            </div>

            <div className="flex-1 min-w-0">{renderPrimaryCTA()}</div>
          </div>
        ) : (
          <div className="w-full">{renderPrimaryCTA()}</div>
        )}

        {user?.user_type !== 'farmer' && (
          <div className="flex flex-col min-[600px]:flex-row items-center gap-[var(--space-3)]">
            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              leftIcon={
                <AppIcon
                  name="heart"
                  filled={isFollowing}
                  size="sm"
                  className={isFollowing ? 'text-error' : undefined}
                />
              }
              className={cn(
                isFollowing
                  ? 'bg-error-container text-on-error-container border-error/40'
                  : 'text-on-surface-variant hover:text-on-surface'
              )}
              onClick={onToggleFollow}
            >
              {isFollowing ? 'Following Harvest' : 'Follow Harvest'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              leftIcon={<AppIcon name="chat" size="sm" className="text-primary" />}
              onClick={onMessageFarmer}
            >
              Message Farmer
            </Button>
          </div>
        )}
      </div>

      {/* Authentic Sourcing & Communication Highlights */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)] mt-[var(--space-8)] pt-[var(--space-6)] border-t border-outline-variant">
        <div className="flex items-center gap-[var(--space-3)] min-w-0">
          <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <AppIcon name="store" size="nav" />
          </div>
          <div className="min-w-0">
            <h4 className="type-label text-on-surface m-0">Direct from Grower</h4>
            <p className="type-caption text-on-surface-variant m-0">
              Grower-set per-unit pricing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-[var(--space-3)] min-w-0">
          <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <AppIcon name="chat" size="nav" />
          </div>
          <div className="min-w-0">
            <h4 className="type-label text-on-surface m-0">Direct Coordination</h4>
            <p className="type-caption text-on-surface-variant m-0">
              Confirm pickup or schedule in chat
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductPurchasePanel;
