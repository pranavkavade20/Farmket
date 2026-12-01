import React from 'react';
import { Badge, Icon, type BadgeVariant } from '@/components/ui';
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
        icon: <Icon name="schedule" size="sm" />,
        label: 'Upcoming',
      };
    case 'GROWING':
      return {
        variant: 'success',
        icon: <Icon name="eco" size="sm" />,
        label: 'Growing',
      };
    case 'READY_FOR_PREBOOKING':
      return {
        variant: 'submitted',
        icon: <Icon name="send" size="sm" />,
        label: 'Pre-Booking Open',
      };
    case 'READY_TO_HARVEST':
      return {
        variant: 'in-review',
        icon: <Icon name="manage_search" size="sm" />,
        label: 'Harvesting Soon',
      };
    case 'AVAILABLE_NOW':
      return {
        variant: 'success',
        icon: <Icon name="check_circle" size="sm" />,
        label: 'Available Now',
      };
    case 'LOW_STOCK':
      return {
        variant: 'pending',
        icon: <Icon name="warning" size="sm" />,
        label: 'Low Stock',
      };
    case 'SOLD_OUT':
      return {
        variant: 'failed',
        icon: <Icon name="cancel" size="sm" />,
        label: 'Sold Out',
      };
    default:
      return {
        variant: 'expired',
        icon: <Icon name="schedule" size="sm" />,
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
