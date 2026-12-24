import React from 'react';
import { AppIcon, Badge, type BadgeVariant } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import type { Product } from '@/types';

interface Props {
  product: Product;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const getBadgeConfig = (
  marketState?: string
): { variant: BadgeVariant; icon: React.ReactNode; labelKey: string } => {
  switch (marketState) {
    case 'UPCOMING':
      return { variant: 'expired', icon: <AppIcon name="clock" size="xs" />, labelKey: 'marketplace.stateUpcoming' };
    case 'GROWING':
      return { variant: 'success', icon: <AppIcon name="leaf" size="xs" />, labelKey: 'marketplace.stateGrowing' };
    case 'READY_FOR_PREBOOKING':
      return { variant: 'submitted', icon: <AppIcon name="send" size="xs" />, labelKey: 'marketplace.statePrebookOpen' };
    case 'READY_TO_HARVEST':
      return { variant: 'in-review', icon: <AppIcon name="search-filter" size="xs" />, labelKey: 'marketplace.stateHarvestSoon' };
    case 'AVAILABLE_NOW':
      return { variant: 'success', icon: <AppIcon name="check-circle" size="xs" />, labelKey: 'marketplace.stateAvailableNow' };
    case 'LOW_STOCK':
      return { variant: 'pending', icon: <AppIcon name="warning" size="xs" />, labelKey: 'marketplace.stateLowStock' };
    case 'SOLD_OUT':
      return { variant: 'failed', icon: <AppIcon name="x-circle" size="xs" />, labelKey: 'marketplace.stateSoldOut' };
    default:
      return { variant: 'expired', icon: <AppIcon name="clock" size="xs" />, labelKey: 'marketplace.statePending' };
  }
};

export const ProductStatusBadge: React.FC<Props> = ({ product, className, size = 'sm' }) => {
  const { t } = useI18n();
  const { variant, icon, labelKey } = getBadgeConfig(product.market_state);

  return (
    <Badge variant={variant} size={size} icon={icon} className={className}>
      {t(labelKey)}
    </Badge>
  );
};

export default ProductStatusBadge;
