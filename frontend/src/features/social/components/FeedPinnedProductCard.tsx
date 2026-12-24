import React from 'react';
import { Link } from 'react-router-dom';
import { AppIcon, Badge, Button, ProgressBar } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getCropStageLabel, getUnitLabel } from '@/i18n/labels';
import type { Product, User } from '@/types';
import { formatCurrencyINR, formatNumber, parseNumericValue } from '@/lib/utils/format';

export interface FeedPinnedProductCardProps {
  product: Product;
  user: User | null;
  onActionClick: (product: Product) => void;
}

export const FeedPinnedProductCard: React.FC<FeedPinnedProductCardProps> = ({
  product,
  user,
  onActionClick,
}) => {
  const { t, locale } = useI18n();
  const showAction =
    user?.user_type !== 'farmer' && user?.user_type !== 'admin';
  const actionLabel = product.is_prebookable
    ? t('socialFeed.prebookHarvestCta')
    : user?.user_type === 'buyer'
      ? t('socialFeed.buyFreshCta')
      : t('socialFeed.viewProduceCta');
  const unitLabel = getUnitLabel(t, product.unit || 'kg');

  return (
    <div className="m-[var(--space-4)] min-[600px]:m-[var(--space-5)] bg-surface-container border border-outline-variant p-[var(--space-4)] rounded-[var(--radius-panel)]">
      <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-3)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            {product.slug ? (
              <Link
                to={`/marketplace/${product.slug}`}
                className="type-subtitle text-on-surface hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
              >
                {product.name}
              </Link>
            ) : (
              <p className="type-subtitle text-on-surface truncate m-0">
                {product.name}
              </p>
            )}
            {product.is_prebookable && (
              <Badge variant="submitted" size="sm" autoIcon={false}>
                {t('socialFeed.prebookBadge')}
              </Badge>
            )}
          </div>

          <p className="type-title text-primary mt-0.5 mb-0 tabular-nums">
            {formatCurrencyINR(parseNumericValue(product.price), { locale })}
            <span className="type-caption text-on-surface-variant ml-1">
              / {unitLabel}
            </span>
          </p>

          <p className="type-caption text-on-surface-variant mt-0.5 m-0 tabular-nums">
            {product.market_state === 'READY_FOR_PREBOOKING'
              ? t('socialFeed.prebookOpenLine')
              : t('socialFeed.inStockLine', {
                  qty: formatNumber(product.available_quantity ?? product.stock_quantity ?? 0, 0),
                  unit: unitLabel,
                })}
          </p>
        </div>

        {showAction && (
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => onActionClick(product)}
            leftIcon={
              <AppIcon
                name={product.is_prebookable ? 'calendar' : 'bag'}
                size="sm"
              />
            }
            className="w-full min-[600px]:w-auto shrink-0"
          >
            {actionLabel}
          </Button>
        )}
      </div>

      {/* Crop Stage & Harvest Countdown Progress */}
      {product.crop_stage && (
        <div className="bg-surface p-[var(--space-3)] rounded-[var(--radius-input)] border border-outline-variant mt-[var(--space-3)] space-y-[var(--space-2)]">
          <div className="flex flex-wrap justify-between items-center gap-[var(--space-2)]">
            <span className="type-caption font-medium text-primary flex items-center gap-1.5 uppercase tracking-wider">
              <AppIcon name="leaf" size="xs" className="shrink-0" />
              <span>{getCropStageLabel(t, product.crop_stage)}</span>
            </span>
            <span className="type-caption text-on-surface-variant flex items-center gap-1 tabular-nums">
              <AppIcon name="calendar" size="xs" className="shrink-0" />
              <span>
                {t('socialFeed.daysToHarvest', {
                  count: formatNumber(product.harvest_countdown ?? 0, 0),
                })}
              </span>
            </span>
          </div>

          <ProgressBar
            value={product.progress_percentage || 0}
            size="sm"
            ariaLabel={t('crops.growthProgressAria')}
          />
        </div>
      )}
    </div>
  );
};

export default FeedPinnedProductCard;
