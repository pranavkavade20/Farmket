import React from 'react';
import { KPICard, computeAverageOrderValue } from '@/components/charts';
import { AppIcon, Skeleton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyINR, formatNumber } from '@/lib/utils';
import type { FarmerAnalyticsKPIs } from '../services/analyticsService';

export interface AnalyticsKpiGridProps {
  kpis?: FarmerAnalyticsKPIs;
  isLoading: boolean;
}

export const AnalyticsKpiGrid: React.FC<AnalyticsKpiGridProps> = ({ kpis, isLoading }) => {
  const { t, locale } = useI18n();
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
        title={t('farmerAnalytics.kpiTotalRevenue')}
        value={formatCurrencyINR(kpis?.total_revenue ?? 0, { locale })}
        icon={<AppIcon name="rupee" size="md" />}
        description={t('farmerAnalytics.kpiDeliveredOrders')}
        variant="brand"
        delay={0}
      />

      <KPICard
        title={t('orders.kpiTotalOrders')}
        value={formatNumber(kpis?.total_orders ?? 0, 0)}
        icon={<AppIcon name="bag" size="md" />}
        description={t('farmerAnalytics.kpiPendingFulfillment', {
          count: kpis?.pending_orders ?? 0,
        })}
        variant="info"
        delay={0.04}
      />

      <KPICard
        title={t('farmerAnalytics.kpiAvgOrderValue')}
        value={formatCurrencyINR(avgOrderValue, { locale })}
        icon={<AppIcon name="trending-up" size="md" />}
        description={t('farmerAnalytics.kpiPerFulfilled')}
        variant="emerald"
        delay={0.08}
      />

      <KPICard
        title={t('farmerAnalytics.kpiProduceListed')}
        value={formatNumber(kpis?.total_products ?? 0, 0)}
        icon={<AppIcon name="package" size="md" />}
        deltaLabel={t('farmerAnalytics.kpiLiveInMarket', {
          count: kpis?.active_products ?? 0,
        })}
        variant="warning"
        delay={0.12}
      />

      <KPICard
        title={t('farmerAnalytics.kpiFarmerRating')}
        value={kpis?.avg_rating ? `${kpis.avg_rating} / 5` : '—'}
        icon={<AppIcon name="star" size="md" />}
        description={t('farmerAnalytics.kpiReviewsCount', {
          count: formatNumber(kpis?.total_reviews ?? 0, 0),
        })}
        variant="warning"
        delay={0.16}
      />

      <KPICard
        title={t('farmerAnalytics.kpiBuyerTraffic')}
        value={formatNumber(kpis?.total_views ?? 0, 0)}
        icon={<AppIcon name="eye" size="md" />}
        description={t('farmerAnalytics.kpiCatalogViews')}
        variant="purple"
        delay={0.2}
      />
    </div>
  );
};
