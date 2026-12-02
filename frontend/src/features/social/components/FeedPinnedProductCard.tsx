import React from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Icon, ProgressBar } from '@/components/ui';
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
  const showAction =
    user?.user_type !== 'farmer' && user?.user_type !== 'admin';
  const actionLabel = product.is_prebookable
    ? 'Pre-Book Harvest'
    : user?.user_type === 'buyer'
      ? 'Buy Fresh'
      : 'View Produce';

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
                Pre-book
              </Badge>
            )}
          </div>

          <p className="type-title text-primary mt-0.5 mb-0 tabular-nums">
            {formatCurrencyINR(parseNumericValue(product.price))}
            <span className="type-caption text-on-surface-variant ml-1">
              / {product.unit || 'kg'}
            </span>
          </p>

          <p className="type-caption text-on-surface-variant mt-0.5 m-0 tabular-nums">
            {product.market_state === 'READY_FOR_PREBOOKING'
              ? 'Harvest pre-booking currently open'
              : `${formatNumber(product.available_quantity ?? product.stock_quantity ?? 0, 0)} ${product.unit || 'kg'} in stock`}
          </p>
        </div>

        {showAction && (
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => onActionClick(product)}
            leftIcon={
              <Icon
                name={product.is_prebookable ? 'calendar_month' : 'shopping_bag'}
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
              <Icon name="eco" className="w-3.5 h-3.5 shrink-0" />
              <span>{product.crop_stage.replace(/_/g, ' ')}</span>
            </span>
            <span className="type-caption text-on-surface-variant flex items-center gap-1 tabular-nums">
              <Icon name="calendar_month" className="w-3.5 h-3.5 shrink-0" />
              <span>
                {formatNumber(product.harvest_countdown ?? 0, 0)} days to harvest
              </span>
            </span>
          </div>

          <ProgressBar
            value={product.progress_percentage || 0}
            size="sm"
            ariaLabel="Crop growth progress"
          />
        </div>
      )}
    </div>
  );
};

export default FeedPinnedProductCard;
