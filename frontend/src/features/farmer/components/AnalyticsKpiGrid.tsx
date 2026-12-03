import React from 'react';
import { KPICard, computeAverageOrderValue } from '@/components/charts';
import { Icon, Skeleton } from '@/components/ui';
import { formatCurrencyINR, formatNumber } from '@/lib/utils';
import type { FarmerAnalyticsKPIs } from '../services/analyticsService';

export interface AnalyticsKpiGridProps {
  kpis?: FarmerAnalyticsKPIs;
  isLoading: boolean;
}

export const AnalyticsKpiGrid: React.FC<AnalyticsKpiGridProps> = ({ kpis, isLoading }) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 space-y-3"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3.5 w-28" />
          </div>
        ))}
      </div>
    );
  }

  const avgOrderValue = computeAverageOrderValue(
    kpis?.total_revenue ?? 0,
    kpis?.total_orders ?? 0
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-6 gap-4">
      <KPICard
        title="Total Revenue"
        value={formatCurrencyINR(kpis?.total_revenue ?? 0)}
        icon={<Icon name="currency_rupee" size="sm" />}
        description="Delivered orders"
        variant="brand"
        delay={0}
      />

      <KPICard
        title="Total Orders"
        value={formatNumber(kpis?.total_orders ?? 0, 0)}
        icon={<Icon name="shopping_bag" size="sm" />}
        description={`${kpis?.pending_orders ?? 0} pending fulfillment`}
        variant="info"
        delay={0.04}
      />

      <KPICard
        title="Avg. Order Value"
        value={formatCurrencyINR(avgOrderValue)}
        icon={<Icon name="trending_up" size="sm" />}
        description="Per fulfilled order"
        variant="emerald"
        delay={0.08}
      />

      <KPICard
        title="Produce Listed"
        value={formatNumber(kpis?.total_products ?? 0, 0)}
        icon={<Icon name="inventory_2" size="sm" />}
        deltaLabel={`${kpis?.active_products ?? 0} live in market`}
        variant="warning"
        delay={0.12}
      />

      <KPICard
        title="Farmer Rating"
        value={kpis?.avg_rating ? `${kpis.avg_rating} / 5` : '—'}
        icon={<Icon name="star" filled size="sm" />}
        description={`${formatNumber(kpis?.total_reviews ?? 0, 0)} reviews`}
        variant="warning"
        delay={0.16}
      />

      <KPICard
        title="Buyer Traffic"
        value={formatNumber(kpis?.total_views ?? 0, 0)}
        icon={<Icon name="visibility" size="sm" />}
        description="Catalog views"
        variant="purple"
        delay={0.2}
      />
    </div>
  );
};
