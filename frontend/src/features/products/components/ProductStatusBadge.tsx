import React from 'react';
import { AppIcon, Badge, type BadgeVariant } from '@/components/ui';
import type { Product } from '@/types';

interface Props {
  product: Product;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const getBadgeConfig = (
  marketState?: string
): { variant: BadgeVariant; icon: React.ReactNode; label: string } => {
  switch (marketState) {
    case 'UPCOMING':
      return {
        variant: 'expired',
        icon: <AppIcon name="clock" size="xs" />,
        label: 'Upcoming',
      };
    case 'GROWING':
      return {
        variant: 'success',
        icon: <AppIcon name="leaf" size="xs" />,
        label: 'Growing',
      };
    case 'READY_FOR_PREBOOKING':
      return {
        variant: 'submitted',
        icon: <AppIcon name="send" size="xs" />,
        label: 'Pre-Booking Open',
      };
    case 'READY_TO_HARVEST':
      return {
        variant: 'in-review',
        icon: <AppIcon name="search-filter" size="xs" />,
        label: 'Harvesting Soon',
      };
    case 'AVAILABLE_NOW':
      return {
        variant: 'success',
        icon: <AppIcon name="check-circle" size="xs" />,
        label: 'Available Now',
      };
    case 'LOW_STOCK':
      return {
        variant: 'pending',
        icon: <AppIcon name="warning" size="xs" />,
        label: 'Low Stock',
      };
    case 'SOLD_OUT':
      return {
        variant: 'failed',
        icon: <AppIcon name="x-circle" size="xs" />,
        label: 'Sold Out',
      };
    default:
      return {
        variant: 'expired',
        icon: <AppIcon name="clock" size="xs" />,
        label: 'Status Pending',
      };
  }
};

export const ProductStatusBadge: React.FC<Props> = ({ product, className, size = 'sm' }) => {
  const { variant, icon, label } = getBadgeConfig(product.market_state);

  return (
    <Badge variant={variant} size={size} icon={icon} className={className}>
      {label}
    </Badge>
  );
};

export default ProductStatusBadge;
