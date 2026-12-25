import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Eye,
  IndianRupee,
  Package,
  ShoppingBag,
  Star,
} from 'lucide-react-native';
import { fetchFarmerAnalytics, fetchFarmerDemandSignals } from '../../api/analytics';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  SegmentedControl,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { getOrderStatusLabel, getUnitLabel } from '../../i18n/labels';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency, formatDate } from '../../utils/format';

type RangeFilter = '3' | '6' | 'all';

export default function FarmerAnalyticsScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [range, setRange] = useState<RangeFilter>('6');
  const isFarmer = user?.user_type === 'farmer';

  const {
    data: analytics,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['farmer-analytics-full', user?.id],
    queryFn: fetchFarmerAnalytics,
    enabled: Boolean(user && isFarmer),
    staleTime: 60_000,
  });

  const { data: demandSignals } = useQuery({
    queryKey: ['farmer-demand-signals', user?.id],
    queryFn: fetchFarmerDemandSignals,
    enabled: Boolean(user && isFarmer),
    staleTime: 60_000,
  });

  const revenueSeries = useMemo(() => {
    const list = analytics?.revenue_trend ?? [];
    if (range === '3') return list.slice(-3);
    if (range === '6') return list.slice(-6);
    return list;
  }, [analytics, range]);

  const ordersSeries = useMemo(() => {
    const list = analytics?.orders_trend ?? [];
    if (range === '3') return list.slice(-3);
    if (range === '6') return list.slice(-6);
    return list;
  }, [analytics, range]);

  const maxRevenue = useMemo(
    () => Math.max(1, ...revenueSeries.map((r) => Number(r.revenue || 0))),
    [revenueSeries]
  );

  const maxOrders = useMemo(
    () => Math.max(1, ...ordersSeries.map((o) => Number(o.orders || 0))),
    [ordersSeries]
  );

  const totalCatValue = useMemo(
    () =>
      Math.max(
        1,
        ...(analytics?.category_distribution ?? []).map((c) => Number(c.value || 0))
      ),
    [analytics]
  );

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('farmerDashboard.salesAnalytics')} showBack />
        <EmptyState
          icon={<BarChart3 size={36} color={colors.brand.text} />}
          title={t('farmerAnalytics.mobileRestrictedTitle')}
          description={t('farmerAnalytics.mobileRestrictedDesc')}
          actionTitle={t('common.goBack')}
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={t('farmerAnalytics.mobileTitle')}
        subtitle={t('farmerAnalytics.mobileSubtitle')}
        showBack
      />

      {isLoading && !analytics ? (
        <LoadingState message={t('farmerAnalytics.mobileLoading')} />
      ) : isError || !analytics ? (
        <ErrorState
          title={t('farmerAnalytics.mobileErrorTitle')}
          description={t('farmerAnalytics.mobileErrorDesc')}
          onRetry={() => refetch()}
          retrying={isRefetching}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 32 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.brand.primary}
            />
          }
        >
          {/* 6 KPI Cards (Symmetric 2-col Rows) */}
          <View style={styles.kpiGrid}>
            <View style={styles.kpiRow}>
              <AppCard variant="elevated" padding="md" style={styles.kpiCard}>
                <View style={styles.kpiHead}>
                  <IndianRupee size={15} color={colors.brand.text} />
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    {t('farmerAnalytics.kpiTotalRevenue')}
                  </AppText>
                </View>
                <AppText variant="h2" weight="bold" color={colors.brand.text} tabularNums numberOfLines={1}>
                  {formatCurrency(analytics.kpis.total_revenue)}
                </AppText>
              </AppCard>

              <AppCard variant="elevated" padding="md" style={styles.kpiCard}>
                <View style={styles.kpiHead}>
                  <ShoppingBag size={15} color={colors.status.infoText} />
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    {t('orders.kpiTotalOrders')}
                  </AppText>
                </View>
                <AppText variant="h2" weight="bold" tabularNums numberOfLines={1}>
                  {analytics.kpis.total_orders}
                </AppText>
                <AppText variant="caption" color={colors.status.warningText} numberOfLines={1}>
                  {t('farmerAnalytics.kpiPendingShort', {
                    count: analytics.kpis.pending_orders,
                  })}
                </AppText>
              </AppCard>
            </View>

            <View style={styles.kpiRow}>
              <AppCard variant="elevated" padding="md" style={styles.kpiCard}>
                <View style={styles.kpiHead}>
                  <Package size={15} color={colors.brand.text} />
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    {t('farmerDashboard.liveListings')}
                  </AppText>
                </View>
                <AppText variant="h2" weight="bold" tabularNums numberOfLines={1}>
                  {analytics.kpis.active_products}
                  <AppText variant="bodySmall" color={colors.text.muted}>
                    /{analytics.kpis.total_products}
                  </AppText>
                </AppText>
              </AppCard>

              <AppCard variant="elevated" padding="md" style={styles.kpiCard}>
                <View style={styles.kpiHead}>
                  <Eye size={15} color={colors.text.secondary} />
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    {t('farmerAnalytics.kpiStoreViews')}
                  </AppText>
                </View>
                <AppText variant="h2" weight="bold" tabularNums numberOfLines={1}>
                  {analytics.kpis.total_views}
                </AppText>
              </AppCard>
            </View>

            <AppCard variant="elevated" padding="md" style={styles.kpiWide}>
              <View style={styles.ratingWide}>
                <View style={styles.kpiHead}>
                  <Star size={16} color={colors.brand.yellow} fill={colors.brand.yellow} />
                  <AppText variant="bodySmall" weight="semibold">
                    {t('farmerAnalytics.kpiAvgBuyerRating')}
                  </AppText>
                </View>
                <AppText variant="h3" weight="bold" tabularNums>
                  {Number(analytics.kpis.avg_rating || 0).toFixed(1)} ★ (
                  {t('farmerAnalytics.kpiReviewsCount', {
                    count: analytics.kpis.total_reviews,
                  })}
                  )
                </AppText>
              </View>
            </AppCard>
          </View>

          <SegmentedControl
            tabs={[
              { key: '3', label: t('farmerAnalytics.rangeLast3m') },
              { key: '6', label: t('farmerAnalytics.rangeLast6m') },
              { key: 'all', label: t('farmerAnalytics.rangeAllTime') },
            ]}
            activeTab={range}
            onTabChange={(k) => setRange(k as RangeFilter)}
          />

          {/* Monthly Revenue Trend Chart */}
          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <AppText variant="h3" weight="bold">
              {t('farmerAnalytics.monthlyRevenueTitle')}
            </AppText>
            {revenueSeries.length === 0 ? (
              <AppText variant="bodySmall" color={colors.text.muted}>
                {t('farmerAnalytics.monthlyRevEmpty')}
              </AppText>
            ) : (
              <View style={styles.chartRows}>
                {revenueSeries.map((pt) => {
                  const pct = Math.max(
                    6,
                    Math.round((Number(pt.revenue || 0) / maxRevenue) * 100)
                  );
                  return (
                    <View key={pt.month} style={styles.barRow}>
                      <AppText variant="caption" weight="semibold" style={styles.monthLabel}>
                        {pt.month}
                      </AppText>
                      <View
                        style={[
                          styles.barTrack,
                          {
                            backgroundColor: colors.background.container,
                            borderRadius: radius.full,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${pct}%`,
                              backgroundColor: colors.brand.primary,
                              borderRadius: radius.full,
                            },
                          ]}
                        />
                      </View>
                      <AppText
                        variant="caption"
                        weight="bold"
                        tabularNums
                        style={styles.valLabel}
                      >
                        {formatCurrency(pt.revenue)}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            )}
          </AppCard>

          {/* Monthly Orders Volume */}
          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <AppText variant="h3" weight="bold">
              {t('farmerAnalytics.ordersVolumeShort')}
            </AppText>
            {ordersSeries.length === 0 ? (
              <AppText variant="bodySmall" color={colors.text.muted}>
                {t('farmerAnalytics.monthlyOrdEmpty')}
              </AppText>
            ) : (
              <View style={styles.chartRows}>
                {ordersSeries.map((pt) => {
                  const pct = Math.max(
                    6,
                    Math.round((Number(pt.orders || 0) / maxOrders) * 100)
                  );
                  return (
                    <View key={pt.month} style={styles.barRow}>
                      <AppText variant="caption" weight="semibold" style={styles.monthLabel}>
                        {pt.month}
                      </AppText>
                      <View
                        style={[
                          styles.barTrack,
                          {
                            backgroundColor: colors.background.container,
                            borderRadius: radius.full,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${pct}%`,
                              backgroundColor: colors.brand.sky,
                              borderRadius: radius.full,
                            },
                          ]}
                        />
                      </View>
                      <AppText
                        variant="caption"
                        weight="bold"
                        tabularNums
                        style={styles.valLabel}
                      >
                        {pt.orders}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            )}
          </AppCard>

          {/* Category Breakdown */}
          {(analytics.category_distribution ?? []).length > 0 ? (
            <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
              <AppText variant="h3" weight="bold">
                {t('farmerAnalytics.produceCategoriesTitle')}
              </AppText>
              <View style={styles.chartRows}>
                {analytics.category_distribution.map((cat) => {
                  const pct = Math.max(
                    8,
                    Math.round((Number(cat.value || 0) / totalCatValue) * 100)
                  );
                  return (
                    <View key={cat.name} style={styles.catRow}>
                      <View style={styles.catHeader}>
                        <AppText variant="bodySmall" weight="semibold">
                          {cat.name}
                        </AppText>
                        <AppText variant="caption" color={colors.text.secondary} tabularNums>
                          {t('farmerAnalytics.listingsCount', { count: cat.value })}
                        </AppText>
                      </View>
                      <View
                        style={[
                          styles.barTrack,
                          {
                            backgroundColor: colors.background.container,
                            borderRadius: radius.full,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${pct}%`,
                              backgroundColor: colors.brand.deep,
                              borderRadius: radius.full,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            </AppCard>
          ) : null}

          {/* Top Products */}
          {(analytics.top_products ?? []).length > 0 ? (
            <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
              <AppText variant="h3" weight="bold">
                {t('farmerAnalytics.topViewedShort')}
              </AppText>
              <View style={styles.listGap}>
                {analytics.top_products.map((prod, idx) => (
                  <View
                    key={`${prod.name}-${idx}`}
                    style={[
                      styles.itemRow,
                      { borderTopColor: colors.border.subtle },
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
                    ]}
                  >
                    <View style={styles.flexOne}>
                      <AppText variant="bodySmall" weight="bold">
                        {prod.name}
                      </AppText>
                      <AppText variant="caption" color={colors.text.secondary}>
                        {t('farmerAnalytics.viewsAndStock', {
                          views: prod.views,
                          stock: prod.stock_quantity,
                        })}
                      </AppText>
                    </View>
                    <AppText variant="bodySmall" weight="bold" color={colors.brand.text} tabularNums>
                      {formatCurrency(prod.price)}
                    </AppText>
                  </View>
                ))}
              </View>
            </AppCard>
          ) : null}

          {/* Demand & Waitlist Signals (P7-FCT-01) */}
          {demandSignals ? (
            <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
              <AppText variant="h3" weight="bold">
                {t('demandSignals.mobileTitle')}
              </AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                {demandSignals.methodology_note}
              </AppText>
              <View style={styles.listGap}>
                <AppText variant="bodySmall" weight="semibold" tabularNums>
                  {t('demandSignals.mobileSummaryLine', {
                    ordered: demandSignals.summary.units_ordered_30d,
                    waitlisted: demandSignals.summary.active_waitlist_buyers,
                  })}
                </AppText>
                {(demandSignals.restock_suggestions ?? []).slice(0, 4).map((item) => {
                  const unitLabel = getUnitLabel(t, item.unit);
                  const priorityLabel =
                    item.priority === 'high'
                      ? t('demandSignals.priorityHigh')
                      : item.priority === 'medium'
                      ? t('demandSignals.priorityMedium')
                      : t('demandSignals.priorityLow');
                  return (
                    <View
                      key={item.product_id}
                      style={[
                        styles.itemRow,
                        { borderTopColor: colors.border.subtle, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
                      ]}
                    >
                      <View style={styles.flexOne}>
                        <AppText variant="bodySmall" weight="bold">
                          {item.product_name}
                        </AppText>
                        <AppText variant="caption" color={colors.text.secondary}>
                          {t('demandSignals.stockOrdersMobileLine', {
                            stock: item.current_stock,
                            unit: unitLabel,
                            ordered: item.units_ordered_30d,
                          })}
                        </AppText>
                      </View>
                      <AppBadge
                        label={
                          item.suggested_restock_units > 0
                            ? `+${item.suggested_restock_units} ${unitLabel}`
                            : priorityLabel.toUpperCase()
                        }
                        variant={item.priority === 'high' ? 'danger' : item.priority === 'medium' ? 'warning' : 'neutral'}
                        size="xs"
                      />
                    </View>
                  );
                })}
              </View>
            </AppCard>
          ) : null}

          {/* Recent Analytics Orders */}
          {(analytics.recent_orders ?? []).length > 0 ? (
            <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
              <AppText variant="h3" weight="bold">
                {t('farmerAnalytics.recentOrdersMobileTitle')}
              </AppText>
              <View style={styles.listGap}>
                {analytics.recent_orders.map((ord, idx) => (
                  <View
                    key={ord.id}
                    style={[
                      styles.itemRow,
                      { borderTopColor: colors.border.subtle },
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
                    ]}
                  >
                    <View style={styles.flexOne}>
                      <AppText
                        variant="bodySmall"
                        weight="bold"
                        onPress={() => router.push(`/order/${ord.id}`)}
                      >
                        {ord.order_number || t('orders.orderNumberFallback', { id: ord.id })}
                      </AppText>
                      <AppText variant="caption" color={colors.text.muted}>
                        {formatDate(ord.created_at, locale)}
                      </AppText>
                    </View>
                    <View style={styles.rightCol}>
                      <AppText variant="bodySmall" weight="bold" tabularNums>
                        {formatCurrency(ord.total_amount)}
                      </AppText>
                      <AppBadge
                        label={getOrderStatusLabel(t, ord.status)}
                        variant="orderStatus"
                        status={ord.status}
                        size="xs"
                      />
                    </View>
                  </View>
                ))}
              </View>
            </AppCard>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  kpiGrid: {
    gap: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    gap: 6,
  },
  kpiWide: {
    width: '100%',
  },
  ratingWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kpiHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionCard: {
    gap: 12,
  },
  chartRows: {
    gap: 10,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  monthLabel: {
    width: 58,
  },
  barTrack: {
    flex: 1,
    height: 10,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
  },
  valLabel: {
    width: 72,
    textAlign: 'right',
  },
  catRow: {
    gap: 4,
  },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  listGap: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  flexOne: {
    flex: 1,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
});
