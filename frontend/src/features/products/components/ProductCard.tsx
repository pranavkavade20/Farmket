import React, { useMemo, useState } from 'react';
import type { Product } from '@/types';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import { Button, Badge, Icon } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR, formatNumber, parseNumericValue } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';

export interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
  hideAddToCart?: boolean;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = React.memo(
  ({ product, onAddToCart, hideAddToCart = false, className }) => {
    const navigate = useNavigate();
    const { cart, addToCart, updateQuantity } = useCart();
    const { user } = useAuth();
    const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

    const rawPrimaryImage =
      product.images?.find((img) => img.is_primary)?.image ??
      product.images?.[0]?.image ??
      null;
    const primaryImage = resolveMediaUrl(rawPrimaryImage);
    const hasValidImage = Boolean(primaryImage && failedImageUrl !== primaryImage);

    const cartItem = cart?.items.find((item) => item.product === product.id);
    const maxStock = product.available_quantity || 0;
    const minOrder = Math.max(1, product.minimum_order || 1);

    const handleDefaultAdd = async () => {
      if (!user) {
        toast.error('Please sign in to add produce to your cart.', {
          action: {
            label: 'Sign In',
            onClick: () => navigate('/login'),
          },
        });
        return;
      }
      if (user.user_type !== 'buyer') {
        toast.info('Cart purchases are available on buyer accounts.');
        return;
      }
      await addToCart(product, minOrder);
    };

    const handleDecrease = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!cartItem) return;
      const nextQty = cartItem.quantity <= 1 ? 0 : cartItem.quantity - 1;
      updateQuantity(cartItem.id, nextQty);
    };

    const handleIncrease = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!cartItem) return;
      if (maxStock > 0 && cartItem.quantity >= maxStock) return;
      updateQuantity(cartItem.id, cartItem.quantity + 1);
    };

    const { ratingText, ratingCount } = useMemo(() => {
      if (product.reviews && product.reviews.length > 0) {
        const sum = product.reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
        const avg = (sum / product.reviews.length).toFixed(1);
        return { ratingText: avg, ratingCount: product.reviews.length };
      }
      return { ratingText: null, ratingCount: 0 };
    }, [product.reviews]);

    const formattedPrice = useMemo(
      () => formatCurrencyINR(parseNumericValue(product.price)),
      [product.price]
    );

    const isAvailable = product.is_available && product.in_stock;
    const isPrebookable =
      product.is_prebookable || product.market_state === 'READY_FOR_PREBOOKING';
    const isGrowing = product.market_state === 'GROWING';
    const reachedMaxStock = maxStock > 0 && Boolean(cartItem && cartItem.quantity >= maxStock);

    const showActionControl =
      !hideAddToCart && user?.user_type !== 'farmer' && user?.user_type !== 'admin';

    const stockLabel = useMemo(() => {
      if (isAvailable) {
        return maxStock > 0
          ? `${formatNumber(maxStock, 0)} ${product.unit} left`
          : 'In stock';
      }
      if (isPrebookable) return 'Reserve now';
      return 'Sold out';
    }, [isAvailable, isPrebookable, maxStock, product.unit]);

    return (
      <article
        className={cn(
          'group relative flex flex-col h-full w-full min-w-0 overflow-hidden rounded-[var(--radius-card)]',
          'border border-outline-variant bg-surface transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:border-outline',
          className
        )}
      >
        {/* Top Priority Badges (max 2 for calm scannability) */}
        <div className="absolute left-[var(--space-3)] top-[var(--space-3)] z-10 flex flex-wrap gap-[var(--space-1)] max-w-[calc(100%-24px)]">
          {product.is_organic && (
            <Badge variant="success" size="sm" icon={<Icon name="eco" size="sm" />}>
              Organic
            </Badge>
          )}

          {!isAvailable && !isPrebookable ? (
            <Badge variant="failed" size="sm">
              Sold Out
            </Badge>
          ) : isPrebookable ? (
            <Badge variant="submitted" size="sm">
              Pre-book
            </Badge>
          ) : isGrowing && product.progress > 0 ? (
            <Badge variant="in-progress" size="sm">
              {formatNumber(product.progress, 0)}% Grown
            </Badge>
          ) : null}
        </div>

        {/* Thumbnail Image Container */}
        <Link
          to={`/marketplace/${product.slug}`}
          className="block w-full overflow-hidden focus-ring rounded-t-[var(--radius-card)]"
          tabIndex={-1}
          aria-hidden="true"
        >
          <div className="relative aspect-[4/3] w-full flex items-center justify-center bg-surface-container border-b border-outline-variant overflow-hidden">
            {hasValidImage && primaryImage ? (
              <img
                src={primaryImage}
                alt={product.name}
                loading="lazy"
                decoding="async"
                onError={() => setFailedImageUrl(primaryImage)}
                className="h-full w-full object-cover transition-transform duration-[var(--motion-base)] ease-[var(--ease-standard)] group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-[var(--space-1)] text-on-surface-variant p-[var(--space-4)]">
                <Icon name="eco" className="w-10 h-10" />
                <span className="type-caption">Farm Harvest</span>
              </div>
            )}
          </div>
        </Link>

        {/* Card Body */}
        <div className="flex flex-1 flex-col p-[var(--space-4)] min-w-0">
          {/* Category & Rating */}
          <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-1)] min-w-0">
            <span className="type-caption font-medium uppercase tracking-wider text-on-surface-variant truncate">
              {product.category_name || 'Farm Harvest'}
            </span>

            {ratingText ? (
              <div className="flex items-center gap-[var(--space-1)] text-warning shrink-0 tabular-nums">
                <Icon name="star" filled className="w-3.5 h-3.5" />
                <span className="type-caption font-medium text-on-surface">
                  {ratingText}
                </span>
                <span className="type-caption text-on-surface-variant">
                  ({formatNumber(ratingCount, 0)})
                </span>
              </div>
            ) : (
              <span className="type-caption font-medium text-on-primary-container bg-primary-container px-[var(--space-2)] py-0.5 rounded-[var(--radius-chip)] shrink-0">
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
            <h3 className="type-subtitle text-on-surface line-clamp-1 group-hover:text-primary transition-colors m-0">
              {product.name}
            </h3>
          </Link>

          {/* Farmer Storefront Attribution */}
          <div className="flex items-center gap-[var(--space-1)] mt-[var(--space-1)] min-w-0">
            <Icon
              name="storefront"
              size="sm"
              className="w-3.5 h-3.5 text-on-surface-variant shrink-0"
            />
            {product.farmer ? (
              <Link
                to={`/farmers/${product.farmer}`}
                className="type-caption text-on-surface-variant hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
                title={`Visit ${product.farmer_name || 'farmer'}'s storefront`}
              >
                {product.farmer_name || 'Farmket Grower'}
              </Link>
            ) : (
              <span className="type-caption text-on-surface-variant truncate">
                {product.farmer_name || 'Farmket Grower'}
              </span>
            )}
          </div>

          {/* Harvest Countdown if growing */}
          {product.harvest_countdown > 0 && isGrowing && (
            <div className="flex items-center gap-[var(--space-1)] mt-[var(--space-2)] type-caption font-medium text-primary tabular-nums">
              <Icon name="schedule" className="w-3.5 h-3.5 shrink-0" />
              <span>
                Ready in {formatNumber(product.harvest_countdown, 0)}{' '}
                {product.harvest_countdown === 1 ? 'day' : 'days'}
              </span>
            </div>
          )}

          {/* Price, Stock & Action Footer */}
          <div className="pt-[var(--space-3)] mt-[var(--space-3)] border-t border-outline-variant flex flex-col gap-[var(--space-3)]">
            <div className="flex items-baseline justify-between gap-[var(--space-2)] min-w-0">
              <div className="flex items-baseline gap-[var(--space-1)] truncate min-w-0">
                <span className="type-title tabular-nums text-on-surface">
                  {formattedPrice}
                </span>
                <span className="type-caption text-on-surface-variant">
                  / {product.unit}
                </span>
              </div>

              <span className="type-caption text-on-surface-variant shrink-0 text-right tabular-nums">
                {stockLabel}
              </span>
            </div>

            {showActionControl &&
              (cartItem ? (
                <div className="flex h-[var(--size-control-h)] w-full items-center justify-between rounded-[var(--radius-button)] bg-secondary-container text-on-secondary-container border border-primary/20 p-[var(--space-1)]">
                  <button
                    type="button"
                    onClick={handleDecrease}
                    aria-label={
                      cartItem.quantity <= 1 ? 'Remove from cart' : 'Decrease quantity'
                    }
                    className="relative flex h-8 w-8 items-center justify-center rounded-full bg-surface text-primary transition-colors state focus-ring cursor-pointer"
                  >
                    <Icon name={cartItem.quantity <= 1 ? 'delete' : 'remove'} size="sm" />
                  </button>
                  <span className="type-label text-on-secondary-container tabular-nums">
                    {formatNumber(cartItem.quantity, 0)}
                  </span>
                  <button
                    type="button"
                    onClick={handleIncrease}
                    disabled={reachedMaxStock}
                    aria-label="Increase quantity"
                    title={reachedMaxStock ? 'Maximum available quantity reached' : undefined}
                    className="relative flex h-8 w-8 items-center justify-center rounded-full bg-surface text-primary transition-colors state focus-ring cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
                  onClick={() => (onAddToCart ? onAddToCart(product) : handleDefaultAdd())}
                  leftIcon={<Icon name="shopping_cart" size="sm" />}
                >
                  Add to Cart
                </Button>
              ) : isPrebookable ? (
                <Link
                  to={`/marketplace/${product.slug}`}
                  className="relative w-full inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] type-label transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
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
              ))}
          </div>
        </div>
      </article>
    );
  }
);

ProductCard.displayName = 'ProductCard';

export default ProductCard;