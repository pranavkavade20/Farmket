import React, { useState, useMemo } from 'react';
import type { Product } from '@/types';
import { Link } from 'react-router-dom';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import { Button, Badge, Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { toast } from 'sonner';

export interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
  hideAddToCart?: boolean;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = React.memo(
  ({ product, onAddToCart, hideAddToCart = false, className }) => {
    const { cart, updateQuantity } = useCart();
    const { user } = useAuth();
    const [isFavorite, setIsFavorite] = useState(false);

    const primaryImage =
      product.images?.find((img) => img.is_primary)?.image ??
      product.images?.[0]?.image ??
      null;

    const cartItem = cart?.items.find((item) => item.product === product.id);

    const handleDecrease = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (cartItem && cartItem.quantity > 1) {
        updateQuantity(cartItem.id, cartItem.quantity - 1);
      }
    };

    const handleIncrease = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (cartItem) {
        updateQuantity(cartItem.id, cartItem.quantity + 1);
      }
    };

    const toggleFavorite = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsFavorite((prev) => {
        const next = !prev;
        toast.success(next ? `Saved "${product.name}" to favorites` : `Removed from favorites`);
        return next;
      });
    };

    // Calculate real rating if reviews exist
    const { ratingText, ratingCount } = useMemo(() => {
      if (product.reviews && product.reviews.length > 0) {
        const sum = product.reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
        const avg = (sum / product.reviews.length).toFixed(1);
        return { ratingText: avg, ratingCount: product.reviews.length };
      }
      return { ratingText: null, ratingCount: 0 };
    }, [product.reviews]);

    const formattedPrice = useMemo(() => {
      const priceNum = parseFloat(product.price || '0');
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 2,
      }).format(priceNum);
    }, [product.price]);

    const isAvailable = product.is_available && product.in_stock;
    const isPrebookable = product.is_prebookable || product.market_state === 'READY_FOR_PREBOOKING';
    const isGrowing = product.market_state === 'GROWING';

    return (
      <div
        className={cn(
          'relative flex flex-col h-full w-full min-w-0 overflow-hidden rounded-[var(--radius-card)]',
          'border border-outline-variant bg-surface transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:border-outline',
          className
        )}
      >
        {/* Top Badges & Wishlist Action */}
        <div className="absolute left-[var(--space-3)] top-[var(--space-3)] z-10 flex flex-wrap gap-[var(--space-1)] max-w-[calc(100%-60px)]">
          {product.is_organic && (
            <Badge variant="success" size="sm" icon={<Icon name="eco" size="sm" />}>
              Organic
            </Badge>
          )}

          {isPrebookable && (
            <Badge variant="submitted" size="sm">
              Pre-book
            </Badge>
          )}

          {isGrowing && product.progress > 0 && (
            <Badge variant="in-progress" size="sm">
              {product.progress}% Grown
            </Badge>
          )}

          {!isAvailable && !isPrebookable && (
            <Badge variant="failed" size="sm">
              Sold Out
            </Badge>
          )}
        </div>

        {/* Wishlist Toggle Button */}
        <div className="absolute right-[var(--space-2)] top-[var(--space-2)] z-10">
          <button
            type="button"
            onClick={toggleFavorite}
            aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
            className={cn(
              'relative flex h-9 w-9 items-center justify-center rounded-full',
              'bg-surface border border-outline-variant transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring cursor-pointer',
              isFavorite
                ? 'text-error border-error/40'
                : 'text-on-surface-variant hover:text-error'
            )}
          >
            <Icon name="favorite" filled={isFavorite} size="sm" />
          </button>
        </div>

        {/* Thumbnail Image Container */}
        <Link
          to={`/marketplace/${product.slug}`}
          className="block w-full overflow-hidden focus-ring rounded-t-[var(--radius-card)]"
          tabIndex={-1}
          aria-hidden="true"
        >
          <div className="relative aspect-[4/3] w-full flex items-center justify-center bg-surface-container p-[var(--space-3)] overflow-hidden">
            {primaryImage ? (
              <img
                src={primaryImage}
                alt={product.name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-[var(--space-1)] text-on-surface-variant">
                <Icon name="eco" className="w-10 h-10" />
                <span className="[font:var(--type-caption)]">Farm Harvest</span>
              </div>
            )}
          </div>
        </Link>

        {/* Card Body & Content */}
        <div className="flex flex-1 flex-col p-[var(--space-4)] min-w-0">
          {/* Category Tag & Rating Bar */}
          <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-1)] min-w-0">
            <span className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant truncate">
              {product.category_name || 'Farm Harvest'}
            </span>

            {ratingText ? (
              <div className="flex items-center gap-[var(--space-1)] text-warning shrink-0">
                <Icon name="star" filled className="w-3.5 h-3.5" />
                <span className="[font:var(--type-caption)] font-medium text-on-surface">
                  {ratingText}
                </span>
                <span className="[font:var(--type-caption)] text-on-surface-variant">
                  ({ratingCount})
                </span>
              </div>
            ) : (
              <span className="[font:var(--type-caption)] font-medium text-on-primary-container bg-primary-container px-[var(--space-2)] py-0.5 rounded-[var(--radius-chip)] shrink-0">
                Fresh
              </span>
            )}
          </div>

          {/* Product Title */}
          <Link
            to={`/marketplace/${product.slug}`}
            className="block min-w-0 focus-ring rounded-[var(--radius-xs)]"
            title={product.name}
          >
            <h3 className="[font:var(--type-subtitle)] text-on-surface line-clamp-1 hover:text-primary transition-colors m-0">
              {product.name}
            </h3>
          </Link>

          {/* Farmer Attribution */}
          <div className="flex items-center gap-[var(--space-1)] mt-[var(--space-1)] min-w-0">
            <span
              className="[font:var(--type-caption)] text-on-surface-variant truncate"
              title={product.farmer_name || 'Verified Farmer'}
            >
              By {product.farmer_name || 'Verified Farmer'}
            </span>
            <Icon name="verified" className="w-3.5 h-3.5 text-primary shrink-0" />
          </div>

          {/* Harvest Countdown if growing */}
          {product.harvest_countdown > 0 && isGrowing && (
            <div className="flex items-center gap-[var(--space-1)] mt-[var(--space-2)] [font:var(--type-caption)] font-medium text-primary">
              <Icon name="schedule" className="w-3.5 h-3.5" />
              <span>Ready in {product.harvest_countdown} days</span>
            </div>
          )}

          {/* Price, Stock & Action Footer */}
          <div className="mt-auto pt-[var(--space-3)] border-t border-outline-variant flex flex-col gap-[var(--space-3)]">
            {/* Price & Unit & Available Quantity */}
            <div className="flex items-baseline justify-between gap-[var(--space-2)] min-w-0">
              <div className="flex items-baseline gap-[var(--space-1)] truncate min-w-0">
                <span className="[font:var(--type-title)] tabular-nums text-on-surface">
                  {formattedPrice}
                </span>
                <span className="[font:var(--type-caption)] text-on-surface-variant">
                  / {product.unit}
                </span>
              </div>

              <span className="[font:var(--type-caption)] text-on-surface-variant shrink-0 text-right">
                {isAvailable
                  ? `${product.available_quantity} ${product.unit} left`
                  : isPrebookable
                  ? 'Reserve now'
                  : 'Sold out'}
              </span>
            </div>

            {/* Interactive Action Button / Counter */}
            {!hideAddToCart && (
              user?.user_type === 'farmer' || user?.user_type === 'admin' ? null : cartItem ? (
                <div className="flex h-[var(--size-control-h)] w-full items-center justify-between rounded-[var(--radius-button)] bg-secondary-container text-on-secondary-container border border-primary/20 p-[var(--space-1)]">
                  <button
                    type="button"
                    onClick={handleDecrease}
                    aria-label="Decrease quantity"
                    className="relative flex h-8 w-8 items-center justify-center rounded-full bg-surface text-primary transition-colors state focus-ring cursor-pointer"
                  >
                    <Icon name="remove" size="sm" />
                  </button>
                  <span className="[font:var(--type-label)] text-on-secondary-container tabular-nums">
                    {cartItem.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={handleIncrease}
                    aria-label="Increase quantity"
                    className="relative flex h-8 w-8 items-center justify-center rounded-full bg-surface text-primary transition-colors state focus-ring cursor-pointer"
                  >
                    <Icon name="add" size="sm" />
                  </button>
                </div>
              ) : isAvailable ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={() => onAddToCart?.(product)}
                  leftIcon={<Icon name="shopping_cart" size="sm" />}
                >
                  Add to Cart
                </Button>
              ) : isPrebookable ? (
                <Link
                  to={`/marketplace/${product.slug}`}
                  className="relative w-full inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] [font:var(--type-label)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
                >
                  <Icon name="schedule" size="sm" className="text-warning" />
                  <span>Pre-order Harvest</span>
                </Link>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  fullWidth
                  disabled
                >
                  Out of Stock
                </Button>
              )
            )}
          </div>
        </div>
      </div>
    );
  }
);

ProductCard.displayName = 'ProductCard';

export default ProductCard;
