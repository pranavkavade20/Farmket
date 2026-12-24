import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AppIcon, Badge, Card, Chip, IconButton } from '@/components/ui';
import type { CartItemDetail } from '@/features/orders/services/orderService';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { formatCurrencyINR, resolveMediaUrl } from '@/lib/utils';
import { cn } from '@/lib/utils/cn';
import {
  filterCartItemsByMode,
  getCartItemMaxQuantity,
  type BasketFilterMode,
  type CartSummary,
} from '../schemas/cartSchemas';

export interface CartItemListProps {
  items: CartItemDetail[];
  filterMode: BasketFilterMode;
  onFilterModeChange: (mode: BasketFilterMode) => void;
  summary: CartSummary;
  updatingItemId: number | null;
  onUpdateQuantity: (itemId: number, newQuantity: number) => void;
  onRemoveItem: (itemId: number) => void;
}

/**
 * Interactive harvest basket list with regular/pre-booking filter pills,
 * stock-aware steppers, resolved product imagery, and removal controls.
 */
export const CartItemList: React.FC<CartItemListProps> = ({
  items,
  filterMode,
  onFilterModeChange,
  summary,
  updatingItemId,
  onUpdateQuantity,
  onRemoveItem,
}) => {
  const { t, locale } = useI18n();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});

  const effectiveFilter: BasketFilterMode =
    (filterMode === 'regular' && summary.regularCount === 0) ||
    (filterMode === 'prebooking' && summary.prebookingCount === 0)
      ? 'all'
      : filterMode;

  const visibleItems = filterCartItemsByMode(items, effectiveFilter);

  const filterChips: { id: BasketFilterMode; label: string; count: number }[] = [
    { id: 'all', label: t('cart.filterAll'), count: summary.itemCount },
    { id: 'regular', label: t('cart.filterReady'), count: summary.regularCount },
    { id: 'prebooking', label: t('cart.filterPrebook'), count: summary.prebookingCount },
  ];

  return (
    <div className="flex flex-col gap-[var(--space-4)] min-w-0">
      {summary.isMixedBasket && (
        <div
          role="region"
          aria-label={t('cart.filterAria')}
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-card)] border border-outline-variant bg-surface-container px-[var(--space-4)] py-[var(--space-3)]"
        >
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            {filterChips.map((chip) => (
              <Chip
                key={chip.id}
                variant="filter"
                selected={effectiveFilter === chip.id}
                onClick={() => onFilterModeChange(chip.id)}
              >
                {chip.label} ({chip.count})
              </Chip>
            ))}
          </div>
          <span className="type-caption text-on-surface-variant">
            {t('cart.mixedWebNote')}
          </span>
        </div>
      )}

      <AnimatePresence initial={false}>
        {visibleItems.map((item) => {
          const isUpdating = updatingItemId === item.id;
          const unit = getUnitLabel(t, item.product_details.unit || 'kg');
          const rawImage =
            item.product_details.images.find((img) => img.is_primary)?.image ||
            item.product_details.images[0]?.image;
          const resolvedImageUrl = resolveMediaUrl(rawImage);
          const showImage = Boolean(resolvedImageUrl) && !failedImages[resolvedImageUrl ?? ''];
          const maxQty = getCartItemMaxQuantity(item);
          const isOutOfStock = !item.is_prebooking && (!item.product_details.in_stock || maxQty === 0);
          const isAtMaxStock = maxQty !== null && item.quantity >= maxQty;

          return (
            <motion.div
              key={item.id}
              layout={!shouldReduceMotion}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -20 }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
            >
              <Card
                variant="default"
                className={cn(
                  'p-[var(--space-4)] min-[600px]:p-[var(--space-5)] hover:border-outline',
                  isOutOfStock && 'border-error/40 bg-error-container/15'
                )}
              >
                <div className="flex flex-col min-[600px]:flex-row gap-[var(--space-4)] min-w-0">
                  <div className="relative h-24 w-24 min-[600px]:h-28 min-[600px]:w-28 shrink-0 rounded-[var(--radius-media)] bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center">
                    {showImage && resolvedImageUrl ? (
                      <img
                        src={resolvedImageUrl}
                        alt={item.product_details.name}
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [resolvedImageUrl]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <AppIcon name="leaf" size="xl" className="text-primary" />
                    )}
                    {item.is_prebooking && (
                      <div className="absolute top-1.5 left-1.5 z-10">
                        <Badge variant="warning" size="sm" autoIcon={false}>
                          {t('cart.preBookBadge')}
                        </Badge>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-[var(--space-3)] min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                          <Link
                            to={`/marketplace/${item.product_details.slug || item.product_details.id}`}
                            className="type-title text-on-surface hover:text-primary transition-standard line-clamp-1 focus-ring rounded-[var(--radius-xs)]"
                          >
                            {item.product_details.name}
                          </Link>
                          {isOutOfStock && (
                            <Badge variant="danger" size="sm" autoIcon={false}>
                              {t('common.outOfStock')}
                            </Badge>
                          )}
                        </div>

                        <p className="type-caption text-on-surface-variant m-0 mt-0.5">
                          {t('cart.byPrefix')}{' '}
                          <strong className="font-medium text-on-surface">
                            {item.product_details.farmer_name || t('cart.verifiedFarmer')}
                          </strong>
                        </p>

                        <p className="type-caption font-medium text-on-surface-variant m-0 mt-1 tabular-nums">
                          {formatCurrencyINR(item.product_details.price, {
                            maximumFractionDigits: 2,
                            locale,
                          })}{' '}
                          / {unit}
                        </p>
                      </div>

                      <IconButton
                        icon="trash"
                        label={t('common.removeFromCartAria', { name: item.product_details.name })}
                        onClick={() => onRemoveItem(item.id)}
                        disabled={isUpdating}
                        className="text-on-surface-variant hover:text-error shrink-0"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] pt-[var(--space-3)] mt-[var(--space-3)] border-t border-outline-variant">
                      <div className="flex flex-wrap items-center gap-[var(--space-3)]">
                        <div className="inline-flex items-center gap-[var(--space-1)] p-1 rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                            disabled={isUpdating}
                            aria-label={`${t('common.decreaseQtyAria')}: ${item.product_details.name}`}
                            className="relative h-8 w-8 rounded-full inline-grid place-items-center bg-surface border border-outline-variant text-on-surface state focus-ring touch-target cursor-pointer disabled:opacity-[var(--state-disabled)] disabled:pointer-events-none"
                          >
                            <AppIcon name="minus" size="sm" />
                          </button>

                          <span className="w-10 text-center type-label text-on-surface tabular-nums select-none">
                            {isUpdating ? (
                              <AppIcon
                                name="loader"
                                size="sm"
                                className="inline-block text-primary"
                              />
                            ) : (
                              item.quantity
                            )}
                          </span>

                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                            disabled={isUpdating || isAtMaxStock || isOutOfStock}
                            aria-label={`${t('common.increaseQtyAria')}: ${item.product_details.name}`}
                            className="relative h-8 w-8 rounded-full inline-grid place-items-center bg-surface border border-outline-variant text-on-surface state focus-ring touch-target cursor-pointer disabled:opacity-[var(--state-disabled)] disabled:pointer-events-none"
                          >
                            <AppIcon name="plus" size="sm" />
                          </button>
                        </div>

                        {isOutOfStock ? (
                          <span className="type-caption text-error">
                            {t('cart.removeOutOfStockInline')}
                          </span>
                        ) : maxQty !== null && isAtMaxStock ? (
                          <span className="type-caption text-on-surface-variant tabular-nums">
                            {t('cart.maxAvailable', { max: maxQty, unit })}
                          </span>
                        ) : null}
                      </div>

                      <div className="text-right ml-auto">
                        <p className="type-caption text-on-surface-variant m-0">{t('cart.subtotal')}</p>
                        <p className="type-title text-on-surface tabular-nums m-0">
                          {formatCurrencyINR(item.subtotal, { locale })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </AnimatePresence>

      <div className="pt-[var(--space-2)]">
        <Link
          to="/marketplace"
          className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] type-label text-on-surface-variant hover:text-primary state focus-ring touch-target"
        >
          <AppIcon name="arrow-left" size="sm" />
          <span>{t('cart.continueBrowsing')}</span>
        </Link>
      </div>
    </div>
  );
};
