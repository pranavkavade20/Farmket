import React, { useMemo, useState } from 'react';
import type { Product } from '@/types';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useCart } from '@/features/buyer';
import { useAuth } from '@/features/auth';
import { productService } from '@/features/products/services/productService';
import { AppIcon, Button, Badge } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR, formatNumber, parseNumericValue } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';

export interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
  onSaveChange?: (product: Product, nextSaved: boolean) => void;
  hideAddToCart?: boolean;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = React.memo(
  ({ product, onAddToCart, onSaveChange, hideAddToCart = false, className }) => {
    const { t, plural, locale } = useI18n();
    const navigate = useNavigate();
    const { cart, addToCart, updateQuantity } = useCart();
    const { user } = useAuth();
    const displayUnit = getUnitLabel(t, product.unit);
    const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
    const [syncedSavedProp, setSyncedSavedProp] = useState<boolean>(Boolean(product.is_saved));
    const [isSaved, setIsSaved] = useState<boolean>(Boolean(product.is_saved));
    const [savingFavorite, setSavingFavorite] = useState(false);

    if (Boolean(product.is_saved) !== syncedSavedProp) {
      const next = Boolean(product.is_saved);
      setSyncedSavedProp(next);
      setIsSaved(next);
    }

    const handleToggleSave = async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!user) {
        toast.error(t('marketplace.signInSaveError'), {
          action: { label: t('nav.signIn'), onClick: () => navigate('/login') },
        });
        return;
      }
      if (user.user_type !== 'buyer') {
        toast.info(t('marketplace.buyerSaveOnly'));
        return;
      }
      if (savingFavorite) return;
      const nextSaved = !isSaved;
      setIsSaved(nextSaved);
      setSavingFavorite(true);
      try {
        if (nextSaved) {
          await productService.saveProduct(product.slug);
          toast.success(t('marketplace.savedItemToast', { name: product.name }));
        } else {
          await productService.unsaveProduct(product.slug);
          toast.success(t('marketplace.removedSavedToast', { name: product.name }));
        }
        onSaveChange?.(product, nextSaved);
      } catch {
        setIsSaved(!nextSaved);
        toast.error(t('marketplace.saveErrorToast'));
      } finally {
        setSavingFavorite(false);
      }
    };

    const rawPrimaryImage =
      product.images?.find((img) => img.is_primary)?.image ??
      product.images?.[0]?.image ??
      null;
    const primaryImage = resolveMediaUrl(rawPrimaryImage);
    const hasValidImage = Boolean(primaryImage && failedImageUrl !== primaryImage);

    const cartItem = cart?.items.find((item) => item.product === product.id);
    const isAvailable = product.is_available && product.in_stock;
    const maxStock = isAvailable
      ? product.stock_quantity || 0
      : product.available_quantity || 0;
    const minOrder = Math.max(1, product.minimum_order || 1);

    const handleDefaultAdd = async () => {
      if (!user) {
        toast.error(t('marketplace.signInCartError'), {
          action: {
            label: t('nav.signIn'),
            onClick: () => navigate('/login'),
          },
        });
        return;
      }
      if (user.user_type !== 'buyer') {
        toast.info(t('marketplace.buyerCartOnly'));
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
      if (typeof product.average_rating === 'number' && product.reviews_count) {
        return {
          ratingText: product.average_rating.toFixed(1),
          ratingCount: product.reviews_count,
        };
      }
      return { ratingText: null, ratingCount: 0 };
    }, [product.reviews, product.average_rating, product.reviews_count]);

    const formattedPrice = useMemo(
      () => formatCurrencyINR(parseNumericValue(product.price), { locale }),
      [product.price, locale]
    );

    const isPrebookable =
      !product.is_prebook_cutoff_reached &&
      (product.is_prebookable || product.market_state === 'READY_FOR_PREBOOKING');
    const cropStage = product.crop_stage ?? product.stage ?? null;
    const cropProgress = product.progress_percentage ?? product.progress ?? 0;
    const isGrowing =
      cropStage === 'PLANTED' ||
      cropStage === 'GROWING' ||
      cropStage === 'NEAR_HARVEST';
    const reachedMaxStock = maxStock > 0 && Boolean(cartItem && cartItem.quantity >= maxStock);

    const showActionControl =
      !hideAddToCart && user?.user_type !== 'farmer' && user?.user_type !== 'admin';

    const stockLabel = useMemo(() => {
      if (isAvailable) {
        return maxStock > 0
          ? t('marketplace.qtyLeft', { count: formatNumber(maxStock, 0), unit: displayUnit })
          : t('marketplace.inStockLower');
      }
      if (isPrebookable) return t('marketplace.reserveNow');
      if (product.is_prebook_cutoff_reached) return t('marketplace.prebookClosedLower');
      return t('marketplace.soldOutLower');
    }, [isAvailable, isPrebookable, maxStock, product.is_prebook_cutoff_reached, displayUnit, t]);

    return (
      <article
        className={cn(
          'group relative flex flex-col h-full w-full min-w-0 overflow-hidden rounded-[var(--radius-card)]',
          'border border-outline-variant bg-surface transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:border-outline',
          className
        )}
      >
        {/* Top Priority Badges (max 2 for calm scannability) */}
        <div className="absolute left-[var(--space-3)] top-[var(--space-3)] z-10 flex flex-wrap gap-[var(--space-1)] max-w-[calc(100%-56px)]">
          {product.is_organic && (
            <Badge variant="success" size="sm" icon={<AppIcon name="leaf" size="xs" />}>
              {t('marketplace.organic')}
            </Badge>
          )}

          {!isAvailable && !isPrebookable ? (
            <Badge variant="failed" size="sm">
              {t('common.soldOut')}
            </Badge>
          ) : isPrebookable ? (
            <Badge variant="submitted" size="sm">
              {t('marketplace.preBook')}
            </Badge>
          ) : isGrowing && cropProgress > 0 ? (
            <Badge variant="in-progress" size="sm">
              {t('marketplace.grownPct', { pct: formatNumber(cropProgress, 0) })}
            </Badge>
          ) : null}
        </div>

        {/* Save Product Control (Buyer & Guest) */}
        {user?.user_type !== 'farmer' && user?.user_type !== 'admin' && (
          <button
            type="button"
            onClick={handleToggleSave}
            disabled={savingFavorite}
            aria-label={
              isSaved
                ? t('marketplace.unsaveAria', { name: product.name })
                : t('marketplace.saveAria', { name: product.name })
            }
            aria-pressed={isSaved}
            title={isSaved ? t('common.saved') : t('marketplace.saveTooltip')}
            className={cn(
              'absolute right-[var(--space-3)] top-[var(--space-3)] z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border shadow-e1 transition-colors state focus-ring cursor-pointer disabled:opacity-60',
              isSaved
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface/90 backdrop-blur-sm text-on-surface border-outline-variant/80 hover:text-primary hover:bg-surface'
            )}
          >
            <AppIcon name="bookmark" filled={isSaved} size="sm" />
          </button>
        )}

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
                <AppIcon name="leaf" size="2xl" />
                <span className="type-caption">{t('marketplace.farmHarvest')}</span>
              </div>
            )}
          </div>
        </Link>

        {/* Card Body */}
        <div className="flex flex-1 flex-col p-[var(--space-4)] min-w-0">
          <div className="flex flex-col pb-[var(--space-3)] min-w-0">
            {/* Category & Rating */}
            <div className="flex items-center justify-between gap-[var(--space-2)] mb-[var(--space-1)] min-w-0">
              <span className="type-caption font-medium uppercase tracking-wider text-on-surface-variant truncate">
                {product.category_name || t('marketplace.farmHarvest')}
              </span>

              {ratingText ? (
                <div className="flex items-center gap-[var(--space-1)] text-warning shrink-0 tabular-nums">
                  <AppIcon name="star" filled size="xs" />
                  <span className="type-caption font-medium text-on-surface">
                    {ratingText}
                  </span>
                  <span className="type-caption text-on-surface-variant">
                    ({formatNumber(ratingCount, 0)})
                  </span>
                </div>
              ) : (
                <span className="type-caption font-medium text-on-primary-container bg-primary-container px-[var(--space-2)] py-0.5 rounded-[var(--radius-chip)] shrink-0">
                  {t('common.fresh')}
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

            {/* Farmer Storefront Attribution & Location/Distance */}
            <div className="flex items-center justify-between gap-[var(--space-2)] mt-[var(--space-1)] min-w-0">
              <div className="flex items-center gap-[var(--space-1)] min-w-0">
                <AppIcon
                  name="store"
                  size="xs"
                  className="text-on-surface-variant shrink-0"
                />
                {product.farmer ? (
                  <Link
                    to={`/farmers/${product.farmer}`}
                    className="type-caption text-on-surface-variant hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
                    title={t('marketplace.visitStorefrontTitle', {
                      name: product.farmer_name || t('roles.farmer'),
                    })}
                  >
                    {product.farm_name || product.farmer_name || t('marketplace.farmketGrower')}
                  </Link>
                ) : (
                  <span className="type-caption text-on-surface-variant truncate">
                    {product.farm_name || product.farmer_name || t('marketplace.farmketGrower')}
                  </span>
                )}
                {product.is_farmer_verified && (
                  <AppIcon
                    name="shield-check"
                    size="xs"
                    className="text-primary shrink-0"
                    aria-label={t('marketplace.verifiedProducerAria')}
                  />
                )}
              </div>

              {typeof product.distance_km === 'number' ? (
                <span className="inline-flex items-center gap-0.5 type-caption font-medium text-brand-text shrink-0 tabular-nums">
                  <AppIcon name="map-pin" size="xs" className="shrink-0" />
                  <span>{formatNumber(product.distance_km, 1)} {t('common.kmUnit')}</span>
                </span>
              ) : product.farm_location ? (
                <span className="inline-flex items-center gap-0.5 type-caption text-on-surface-variant truncate max-w-[110px]">
                  <AppIcon name="map-pin" size="xs" className="shrink-0" />
                  <span className="truncate">{product.farm_location}</span>
                </span>
              ) : null}
            </div>

            {/* Harvest Countdown if growing */}
            {product.harvest_countdown > 0 && isGrowing && (
              <div className="flex items-center gap-[var(--space-1)] mt-[var(--space-2)] type-caption font-medium text-primary tabular-nums">
                <AppIcon name="clock" size="xs" className="shrink-0" />
                <span>{plural('marketplace.readyInDays', product.harvest_countdown)}</span>
              </div>
            )}
          </div>

          {/* Price, Stock & Action Footer */}
          <div className="mt-auto pt-[var(--space-3)] border-t border-outline-variant flex flex-col gap-[var(--space-3)]">
            <div className="flex items-baseline justify-between gap-[var(--space-2)] min-w-0">
              <div className="flex items-baseline gap-[var(--space-1)] truncate min-w-0">
                <span className="type-title tabular-nums text-on-surface">
                  {formattedPrice}
                </span>
                <span className="type-caption text-on-surface-variant">
                  / {displayUnit}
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
                      cartItem.quantity <= 1
                        ? t('common.removeFromCartAria')
                        : t('common.decreaseQtyAria')
                    }
                    className="relative flex h-8 w-8 items-center justify-center rounded-full bg-surface text-primary transition-colors state focus-ring cursor-pointer"
                  >
                    <AppIcon name={cartItem.quantity <= 1 ? 'trash' : 'minus'} size="sm" />
                  </button>
                  <span className="type-label text-on-secondary-container tabular-nums">
                    {formatNumber(cartItem.quantity, 0)}
                  </span>
                  <button
                    type="button"
                    onClick={handleIncrease}
                    disabled={reachedMaxStock}
                    aria-label={t('common.increaseQtyAria')}
                    title={reachedMaxStock ? t('common.maxQtyReached') : undefined}
                    className="relative flex h-8 w-8 items-center justify-center rounded-full bg-surface text-primary transition-colors state focus-ring cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <AppIcon name="plus" size="sm" />
                  </button>
                </div>
              ) : isAvailable ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={() => (onAddToCart ? onAddToCart(product) : handleDefaultAdd())}
                  leftIcon={<AppIcon name="cart" size="sm" />}
                >
                  {t('marketplace.addToCart')}
                </Button>
              ) : isPrebookable ? (
                <Link
                  to={`/marketplace/${product.slug}`}
                  className="relative w-full inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] type-label transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] state focus-ring touch-target whitespace-nowrap"
                >
                  <AppIcon name="clock" size="sm" className="text-warning" />
                  <span>{t('marketplace.preorderHarvest')}</span>
                </Link>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  fullWidth
                  disabled
                >
                  {product.is_prebook_cutoff_reached ? t('marketplace.prebookClosed') : t('common.outOfStock')}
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