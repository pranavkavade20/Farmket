import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppIcon, Badge, Button, ProgressBar } from '@/components/ui';
import type { Product, User } from '@/types';
import type { CropGrowth } from '@/types/crops';
import CropTimeline from '@/features/products/components/CropTimeline';
import { HarvestCountdown } from '@/features/products/components/HarvestCountdown';
import { DemandMeter } from '@/features/products/components/DemandMeter';
import { productService } from '@/features/products/services/productService';
import { useI18n } from '@/i18n/I18nContext';
import { getCropStageLabel, getUnitLabel } from '@/i18n/labels';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR, formatDate, formatNumber } from '@/lib/utils/format';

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
  isSaved?: boolean;
  savingBookmark?: boolean;
  onAddToCart: () => void;
  onOpenReservation: () => void;
  onOpenWaitlist: () => void;
  onToggleFollow: () => void;
  onToggleSave?: () => void;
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
  isSaved = false,
  savingBookmark = false,
  onAddToCart,
  onOpenReservation,
  onOpenWaitlist,
  onToggleFollow,
  onToggleSave,
  onMessageFarmer,
  onNavigateLogin,
}) => {
  const { t, plural, locale } = useI18n();
  const displayUnit = getUnitLabel(t, product.unit);
  const minOrder = Math.max(1, product.minimum_order || 1);
  const isAvailableNow = product.is_available && product.in_stock;
  const maxAvailable = isAvailableNow
    ? product.stock_quantity || 0
    : product.available_quantity || 0;
  const cropStage = product.crop_stage ?? product.stage ?? null;

  const [mandiCmp, setMandiCmp] = useState<{
    comparable: boolean;
    primary_benchmark?: {
      commodity_name: string;
      market_name: string;
      modal_price: string;
      min_price: string;
      max_price: string;
      unit: string;
      reference_date: string;
      source_label: string;
    };
    delta_percent?: number;
    price_position?: 'below_mandi' | 'above_mandi' | 'at_mandi';
    source_label?: string;
    reference_date?: string;
  } | null>(null);

  useEffect(() => {
    if (!product?.slug) return;
    let active = true;
    productService
      .getMandiComparison(product.slug)
      .then((res) => {
        if (active) setMandiCmp(res);
      })
      .catch(() => {
        if (active) setMandiCmp(null);
      });
    return () => {
      active = false;
    };
  }, [product?.slug]);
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
          {t('product.signInToBuy')}
        </Button>
      );
    }

    if (user.user_type === 'farmer' || user.user_type === 'admin') {
      return (
        <Button type="button" variant="outline" size="lg" fullWidth disabled>
          {user.user_type === 'farmer' ? t('product.farmersCannotBuy') : t('product.adminsCannotBuy')}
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
            {t('product.buyNow')}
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
            {t('product.buyNowLowStock')}
          </Button>
        );
      case 'READY_FOR_PREBOOKING':
        if (product.is_prebook_cutoff_reached) {
          return (
            <Button type="button" variant="outline" size="lg" fullWidth disabled>
              {t('product.prebookingClosed')}
            </Button>
          );
        }
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<AppIcon name="calendar" size="sm" />}
            onClick={onOpenReservation}
          >
            {t('product.reserveHarvest')}
          </Button>
        );
      case 'READY_TO_HARVEST':
        if (product.is_prebook_cutoff_reached) {
          return (
            <Button type="button" variant="outline" size="lg" fullWidth disabled>
              {t('product.prebookingClosed')}
            </Button>
          );
        }
        return (
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<AppIcon name="calendar" size="sm" />}
            onClick={onOpenReservation}
          >
            {t('product.priorityReservation')}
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
            {t('product.joinWaitlist')}
          </Button>
        );
      default:
        return (
          <Button type="button" variant="outline" size="lg" fullWidth disabled>
            {t('product.unavailable')}
          </Button>
        );
    }
  };

  return (
    <div className="flex flex-col justify-start min-w-0">
      <div className="mb-[var(--space-6)]">
        <span className="type-caption font-medium uppercase tracking-wider text-primary mb-[var(--space-2)] inline-block">
          {product.category_name || t('marketplace.farmHarvest')}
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
                {avgRating} ({plural('product.reviewCount', reviewsCount)})
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-[var(--space-1)] bg-primary-container text-on-primary-container border border-primary/20 px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] type-label">
              <AppIcon name="leaf" size="sm" />
              <span>{t('product.freshHarvest')}</span>
            </div>
          )}

          {product.farmer ? (
            <Link
              to={`/farmers/${product.farmer}`}
              className="state focus-ring inline-flex items-center gap-[var(--space-1)] text-on-surface hover:text-primary type-label bg-surface-container border border-outline-variant hover:border-outline px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] transition-colors"
              title={t('product.visitStorefrontTitle', { name: product.farmer_name || t('product.farmketGrower') })}
            >
              <AppIcon name="store" size="sm" className="text-primary shrink-0" />
              <span className="truncate max-w-[220px]">
                {product.farmer_name || t('product.farmketGrower')}
              </span>
              <AppIcon name="arrow-up-right" size="sm" className="text-on-surface-variant shrink-0" />
            </Link>
          ) : (
            <div className="inline-flex items-center gap-[var(--space-1)] text-on-surface type-label bg-surface-container border border-outline-variant px-[var(--space-3)] min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)]">
              <AppIcon name="store" size="sm" className="text-primary shrink-0" />
              <span>{product.farmer_name || t('product.farmketGrower')}</span>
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
              / {displayUnit}
            </span>
          </div>
          <div className="text-right">
            <span className="type-body text-on-surface-variant tabular-nums block">
              {isAvailableNow
                ? t('product.availableQty', { qty: formatNumber(maxAvailable, 0), unit: displayUnit })
                : product.is_prebookable
                  ? t('product.openToReserveQty', { qty: formatNumber(maxAvailable, 0), unit: displayUnit })
                  : t('product.currentlyOutOfStock')}
            </span>
            {minOrder > 1 && (
              <span className="type-caption text-on-surface-variant tabular-nums">
                {t('product.minOrder', { qty: formatNumber(minOrder, 0), unit: displayUnit })}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Description & Harvest Date */}
      <div className="mb-[var(--space-6)] space-y-[var(--space-2)]">
        <h2 className="type-caption font-medium text-on-surface-variant uppercase tracking-wider m-0">
          {t('product.aboutHarvest')}
        </h2>
        <p className="type-body-large text-on-surface-variant m-0 max-w-[75ch]">
          {product.description || t('product.defaultDesc')}
        </p>
        {product.harvest_date && (
          <p className="inline-flex items-center gap-[var(--space-1)] type-caption text-on-surface-variant tabular-nums m-0">
            <AppIcon name="calendar" size="sm" className="text-primary shrink-0" />
            <span>{t('product.harvestDateLabel', { date: formatDate(product.harvest_date, undefined, locale) })}</span>
          </p>
        )}

        {(product.harvest_grade ||
          product.shelf_life_days ||
          product.harvest_lot_code ||
          product.storage_tip) && (
          <div className="mt-[var(--space-3)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container-low p-[var(--space-3)] space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 type-caption text-on-surface">
              {product.harvest_grade && (
                <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container px-2.5 py-0.5 font-medium">
                  <AppIcon name="tag" size="xs" />
                  {product.harvest_grade === 'grade_a'
                    ? t('grades.gradeA')
                    : product.harvest_grade === 'grade_b'
                    ? t('grades.gradeB')
                    : product.harvest_grade === 'heirloom'
                    ? t('grades.heirloomSelect')
                    : product.harvest_grade}
                </span>
              )}
              {typeof product.shelf_life_days === 'number' && product.shelf_life_days > 0 && (
                <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-surface border border-outline-variant px-2.5 py-0.5 tabular-nums">
                  <AppIcon name="clock" size="xs" className="text-primary" />
                  {plural('product.bestWithin', product.shelf_life_days)}
                </span>
              )}
              {product.harvest_lot_code && (
                <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-surface border border-outline-variant px-2.5 py-0.5 font-mono">
                  {t('product.lotPrefix', { code: product.harvest_lot_code })}
                </span>
              )}
            </div>
            {product.storage_tip && (
              <p className="type-caption text-on-surface-variant m-0">
                {t('product.storageTip', { tip: product.storage_tip })}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Crop Growth & Pre-booking card if linked */}
      {product.market_state !== 'AVAILABLE_NOW' && product.active_crop_growth_id && (
        <div className="mb-[var(--space-6)] bg-surface-container rounded-[var(--radius-card)] p-[var(--space-5)] border border-outline-variant">
          <div className="flex flex-wrap justify-between items-start gap-[var(--space-3)] mb-[var(--space-4)]">
            <div>
              <h3 className="type-subtitle text-on-surface m-0">
                {t('product.cropGrowthPrebooking')}
              </h3>
              <p className="type-body text-on-surface-variant m-0">
                {t('product.currentLotProgress')}
              </p>
            </div>
            {product.harvest_countdown > 0 && (
              <HarvestCountdown days={product.harvest_countdown} />
            )}
          </div>

          <ProgressBar
            value={cropProgress}
            label={
              <span>
                {cropStage
                  ? getCropStageLabel(t, cropStage)
                  : t('crops.growthProgress')}
              </span>
            }
            showValue
            ariaLabel={
              cropStage
                ? t('crops.growthProgressAria', { stage: getCropStageLabel(t, cropStage) })
                : t('crops.growthProgress')
            }
            className="mb-[var(--space-4)]"
          />

          <div className="grid grid-cols-2 gap-[var(--space-3)] mb-[var(--space-4)]">
            <div className="bg-surface rounded-[var(--radius-card)] p-[var(--space-3)] border border-outline-variant">
              <p className="type-caption text-on-surface-variant font-medium uppercase mb-0.5 m-0">
                {t('product.reservedCaps')}
              </p>
              <p className="type-subtitle tabular-nums text-on-surface m-0">
                {formatNumber(product.reserved_quantity, 0)} {displayUnit}
              </p>
            </div>
            <div className="bg-surface rounded-[var(--radius-card)] p-[var(--space-3)] border border-outline-variant">
              <p className="type-caption text-on-surface-variant font-medium uppercase mb-0.5 m-0">
                {t('product.remainingCaps')}
              </p>
              <p className="type-subtitle tabular-nums text-on-surface m-0">
                {formatNumber(maxAvailable, 0)} {displayUnit}
              </p>
            </div>
          </div>

          {(product.expected_harvest_date || (product.prebook_cutoff_days ?? 0) > 0) && (
            <div className="mb-[var(--space-3)] rounded-[var(--radius-md)] border border-outline-variant bg-surface px-3 py-2 flex flex-wrap items-center justify-between gap-2 type-caption">
              {product.expected_harvest_date && (
                <span className="text-on-surface-variant tabular-nums">
                  {t('product.expectedHarvestEta')} <strong className="text-on-surface">{formatDate(product.expected_harvest_date, undefined, locale)}</strong>
                </span>
              )}
              {(product.prebook_cutoff_days ?? 0) > 0 && product.prebook_closes_on && (
                <span
                  className={
                    product.is_prebook_cutoff_reached
                      ? 'font-medium text-warning'
                      : 'text-on-surface-variant tabular-nums'
                  }
                >
                  {product.is_prebook_cutoff_reached
                    ? t('product.prebookClosedOn', { date: formatDate(product.prebook_closes_on, undefined, locale) })
                    : t('product.prebookClosesWithDays', { date: formatDate(product.prebook_closes_on, undefined, locale), days: product.prebook_cutoff_days ?? 0 })}
                </span>
              )}
            </div>
          )}

          {product.reservation_count > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] pt-[var(--space-3)] border-t border-outline-variant">
              <span className="type-caption font-medium text-on-surface-variant tabular-nums">
                {plural('product.buyersReserved', product.reservation_count)}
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
                aria-label={t('common.decreaseQtyAria')}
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
                aria-label={t('common.increaseQtyAria')}
              >
                <AppIcon name="plus" size="sm" />
              </button>
            </div>

            <div className="flex-1 min-w-0">{renderPrimaryCTA()}</div>
          </div>
        ) : (
          <div className="w-full">{renderPrimaryCTA()}</div>
        )}

        {user?.user_type !== 'farmer' && user?.user_type !== 'admin' && (
          <div className="flex flex-col min-[600px]:flex-row items-center gap-[var(--space-3)]">
            {onToggleSave && (
              <Button
                type="button"
                variant={isSaved ? 'tonal' : 'outline'}
                size="md"
                fullWidth
                isLoading={savingBookmark}
                leftIcon={
                  <AppIcon
                    name="bookmark"
                    filled={isSaved}
                    size="sm"
                    className={isSaved ? 'text-primary' : undefined}
                  />
                }
                onClick={onToggleSave}
              >
                {isSaved ? t('product.savedProduceBtn') : t('product.saveProduceBtn')}
              </Button>
            )}

            {product.active_crop_growth_id && (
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
                {isFollowing ? t('product.followingHarvestBtn') : t('product.followHarvestBtn')}
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              leftIcon={<AppIcon name="chat" size="sm" className="text-primary" />}
              onClick={onMessageFarmer}
            >
              {t('product.messageFarmer')}
            </Button>
          </div>
        )}
      </div>

      {/* Local Mandi Reference Comparison (P7-MND-01) */}
      {mandiCmp?.comparable && mandiCmp.primary_benchmark && (
        <div className="mt-[var(--space-5)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container-low p-[var(--space-4)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AppIcon name="scale" size="sm" className="text-primary shrink-0" />
              <span className="type-label text-on-surface">{t('product.vsLocalMandi')}</span>
            </div>
            <Badge
              variant={
                mandiCmp.price_position === 'below_mandi'
                  ? 'success'
                  : mandiCmp.price_position === 'above_mandi'
                    ? 'warning'
                    : 'neutral'
              }
              size="sm"
            >
              {mandiCmp.price_position === 'below_mandi'
                ? t('product.belowMandiModal', { pct: Math.abs(mandiCmp.delta_percent ?? 0) })
                : mandiCmp.price_position === 'above_mandi'
                  ? t('product.aboveMandiModal', { pct: Math.abs(mandiCmp.delta_percent ?? 0) })
                  : t('product.atMandiModal')}
            </Badge>
          </div>
          <p className="type-body-small text-on-surface tabular-nums m-0">
            {t('product.mandiModalLine', { market: mandiCmp.primary_benchmark.market_name })}{' '}
            <strong>{formatCurrencyINR(mandiCmp.primary_benchmark.modal_price, { locale })}</strong> /{' '}
            {getUnitLabel(t, mandiCmp.primary_benchmark.unit)}{' '}
            {t('product.mandiRange', {
              min: formatCurrencyINR(mandiCmp.primary_benchmark.min_price, { locale }),
              max: formatCurrencyINR(mandiCmp.primary_benchmark.max_price, { locale }),
            })}
          </p>
          <p className="type-caption text-on-surface-variant m-0">
            {t('product.mandiSourceUpdated', {
              source: mandiCmp.source_label || '',
              date: formatDate(mandiCmp.reference_date || mandiCmp.primary_benchmark.reference_date, undefined, locale),
            })}
          </p>
        </div>
      )}

      {/* Authentic Sourcing & Communication Highlights */}
      <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-4)] mt-[var(--space-8)] pt-[var(--space-6)] border-t border-outline-variant">
        <div className="flex items-center gap-[var(--space-3)] min-w-0">
          <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <AppIcon name="store" size="nav" />
          </div>
          <div className="min-w-0">
            <h4 className="type-label text-on-surface m-0">{t('product.directFromGrowerTitle')}</h4>
            <p className="type-caption text-on-surface-variant m-0">
              {t('product.directFromGrowerDesc')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-[var(--space-3)] min-w-0">
          <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <AppIcon name="chat" size="nav" />
          </div>
          <div className="min-w-0">
            <h4 className="type-label text-on-surface m-0">{t('product.directCoordTitle')}</h4>
            <p className="type-caption text-on-surface-variant m-0">
              {t('product.directCoordDesc')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductPurchasePanel;
