import React from 'react';
import { KPICard } from '@/components/charts';
import { AppIcon, StatCardSkeleton, type AppIconName } from '@/components/ui';

export interface OrderStatItem {
  key?: string;
  title: string;
  value: string | number;
  icon: AppIconName;
  variant: 'brand' | 'info' | 'warning' | 'emerald';
  description?: string;
  onClick?: () => void;
}

export interface OrderStatsStripProps {
  items: OrderStatItem[];
  loading?: boolean;
}

/**
 * Shared 4-card metrics strip backed by KPICard and StatCardSkeleton
 * for both Orders and Pre-Bookings dashboards.
 */
export const OrderStatsStrip: React.FC<OrderStatsStripProps> = ({
  items,
  loading = false,
}) => {
  if (loading) {
    return (
      <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]">
        {items.map((item, idx) => (
          <StatCardSkeleton key={item.key ?? idx} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 min-[840px]:grid-cols-4 gap-[var(--space-3)] min-[600px]:gap-[var(--space-4)]">
      {items.map((item, idx) => (
        <KPICard
          key={item.key ?? idx}
          title={item.title}
          value={item.value}
          icon={<AppIcon name={item.icon} size="sm" />}
          variant={item.variant}
          description={item.description}
          delay={idx * 0.04}
          onClick={item.onClick}
        />
      ))}
    </div>
  );
};
