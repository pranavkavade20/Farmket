import {
  getActiveLocale,
  translateActive,
  type SupportedLocale,
  type TranslateFn,
} from '../../../i18n/I18nContext.tsx';
import { formatDate } from '../../../lib/utils/format.ts';
import type {
  AdminMarketplaceData,
  AdminUserData,
  TrendPoint,
} from '../services/adminAnalyticsService.ts';

export interface UserCohortSummary {
  totalFarmers: number;
  totalBuyers: number;
  totalUsers: number;
  activeUsers: number;
  buyerRatio: string;
  activeSharePct: number;
}

export interface MarketplaceOrderSummary {
  totalOrders: number;
  deliveredCount: number;
  pendingCount: number;
  cancelledCount: number;
  activePipelineCount: number;
  fulfillmentRate: number;
  cancellationRate: string;
}

export interface RevenueWindowSummary {
  gmv: number;
  aov: number;
  buyerLtv: number;
  trailing30Total: number;
  activeDaysCount: number;
  peakRevenue: number;
}

export function computeUserCohortSummary(data?: AdminUserData | null): UserCohortSummary {
  const growthList = data?.user_growth || [];
  const calculatedFarmers = growthList.reduce((acc, curr) => acc + (curr.farmer || 0), 0);
  const calculatedBuyers = growthList.reduce((acc, curr) => acc + (curr.buyer || 0), 0);

  const totalFarmers = data?.total_farmers ?? calculatedFarmers;
  const totalBuyers = data?.total_buyers ?? calculatedBuyers;
  const totalUsers = totalFarmers + totalBuyers;
  const activeUsers = data?.active_users ?? Math.round(totalUsers * 0.42);
  const buyerRatio = totalFarmers > 0 ? (totalBuyers / totalFarmers).toFixed(1) : '0';
  const activeSharePct = totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0;

  return {
    totalFarmers,
    totalBuyers,
    totalUsers,
    activeUsers,
    buyerRatio,
    activeSharePct,
  };
}

export function computeMarketplaceOrderSummary(
  data?: AdminMarketplaceData | null
): MarketplaceOrderSummary {
  const orderStatuses = data?.order_status || [];
  const totalOrdersCalc = orderStatuses.reduce((acc, curr) => acc + (curr.count || 0), 0);
  const totalOrders = data?.total_orders ?? totalOrdersCalc;

  const findCount = (target: string) =>
    orderStatuses.find((s) => s.status.toLowerCase() === target)?.count;

  const deliveredCount = findCount('delivered') ?? data?.delivered_orders ?? 0;
  const pendingCount = findCount('pending') ?? data?.pending_orders ?? 0;
  const cancelledCount = findCount('cancelled') ?? 0;

  const activePipelineCount = orderStatuses
    .filter((s) => ['processing', 'shipped', 'pending'].includes(s.status.toLowerCase()))
    .reduce((acc, curr) => acc + (curr.count || 0), 0);

  const fulfillmentRate =
    totalOrders > 0 ? Math.round((deliveredCount / totalOrders) * 100) : 0;
  const cancellationRate =
    totalOrders > 0 ? ((cancelledCount / totalOrders) * 100).toFixed(1) : '0';

  return {
    totalOrders,
    deliveredCount,
    pendingCount,
    cancelledCount,
    activePipelineCount,
    fulfillmentRate,
    cancellationRate,
  };
}

export function computeRevenueWindowSummary(
  gmv: number,
  totalOrders: number,
  totalBuyers: number,
  revenueTrend: TrendPoint[] = []
): RevenueWindowSummary {
  const aov = totalOrders > 0 ? gmv / totalOrders : 0;
  const buyerLtv = totalBuyers > 0 ? gmv / totalBuyers : 0;

  let trailing30Total = 0;
  let activeDaysCount = 0;
  let peakRevenue = 0;

  for (const pt of revenueTrend) {
    const rev = pt.revenue || 0;
    trailing30Total += rev;
    if (rev > 0) activeDaysCount += 1;
    if (rev > peakRevenue) peakRevenue = rev;
  }

  return {
    gmv,
    aov,
    buyerLtv,
    trailing30Total,
    activeDaysCount,
    peakRevenue,
  };
}

export function formatDaysUntilHarvest(
  dateStr: string,
  referenceMs: number = Date.now(),
  t: TranslateFn = translateActive,
  locale: SupportedLocale = getActiveLocale()
): string {
  const target = new Date(dateStr).getTime();
  if (Number.isNaN(target)) return formatDate(dateStr, undefined, locale);
  const diffDays = Math.ceil((target - referenceMs) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return t('adminCrops.harvestingNow', 'Harvesting now');
  if (diffDays === 0) return t('adminCrops.dueToday', 'Due today');
  if (diffDays === 1) return t('adminCrops.tomorrow', 'Tomorrow');
  return t('adminCrops.inDays', { days: diffDays }, `In ${diffDays} days`);
}
