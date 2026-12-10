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
  CalendarClock,
  IndianRupee,
  ShoppingBag,
} from 'lucide-react-native';
import { fetchBuyerAnalytics } from '../api/analytics';
import {
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatCurrency } from '../utils/format';

type RangeFilter = '3' | '6' | 'all';

export default function BuyerAnalyticsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [range, setRange] = useState<RangeFilter>('6');
  const isBuyer = user?.user_type === 'buyer';

  const {
    data: analytics,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['buyer-analytics', user?.id],
    queryFn: fetchBuyerAnalytics,
    enabled: Boolean(user && isBuyer),
  });

  const spendSeries = useMemo(() => {
    const list = analytics?.spend_trend ?? [];
    if (range === '3') return list.slice(-3);
    if (range === '6') return list.slice(-6);
    return list;
  }, [analytics, range]);

  const maxSpend = useMemo(
    () => Math.max(1, ...spendSeries.map((pt) => Number(pt.spent || 0))),
    [spendSeries]
  );

  const periodSpend = useMemo(
    () => spendSeries.reduce((sum, pt) => sum + Number(pt.spent || 0), 0),
    [spendSeries]
  );

  const hasSpendActivity = useMemo(
    () => spendSeries.some((pt) => Number(pt.spent || 0) > 0),
    [spendSeries]
  );

  if (!user || !isBuyer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Spend Analytics" showBack />
        <EmptyState
          icon={<BarChart3 size={36} color={colors.brand.text} />}
          title="Buyer Analytics Only"
          description="Sign in with a Buyer account to track your delivered order spend and monthly trends."
          actionTitle="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title="Spend Analytics"
        subtitle="Delivered spend & order overview"
        showBack
      />

      {isLoading && !analytics ? (
        <LoadingState message="Loading your spend insights..." />
      ) : isError || !analytics ? (
        <ErrorState
          title="Analytics unavailable"
          description="Could not load your spend analytics right now."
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
          {/* KPI Summary Grid */}
          <View style={styles.kpiGrid}>
            <AppCard variant="elevated" padding="md" style={styles.kpiWide}>
              <View style={styles.kpiHead}>
                <IndianRupee size={15} color={colors.brand.text} />
                <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                  Total Delivered Spend
                </AppText>
              </View>
              <AppText variant="h1" weight="bold" color={colors.brand.text} tabularNums numberOfLines={1}>
                {formatCurrency(analytics.kpis.total_spent)}
              </AppText>
              <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                Across completed farm-direct orders
              </AppText>
            </AppCard>

            <View style={styles.kpiRow}>
              <AppCard variant="elevated" padding="md" style={styles.kpiCard}>
                <View style={styles.kpiHead}>
                  <ShoppingBag size={15} color={colors.status.infoText} />
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    Total Orders
                  </AppText>
                </View>
                <AppText variant="h2" weight="bold" tabularNums numberOfLines={1}>
                  {analytics.kpis.total_orders}
                </AppText>
              </AppCard>

              <AppCard variant="elevated" padding="md" style={styles.kpiCard}>
                <View style={styles.kpiHead}>
                  <CalendarClock size={15} color={colors.status.warningText} />
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    In Progress
                  </AppText>
                </View>
                <AppText
                  variant="h2"
                  weight="bold"
                  color={
                    analytics.kpis.pending_orders > 0
                      ? colors.status.warningText
                      : colors.text.primary
                  }
                  tabularNums
                  numberOfLines={1}
                >
                  {analytics.kpis.pending_orders}
                </AppText>
              </AppCard>
            </View>
          </View>

          <SegmentedControl
            tabs={[
              { key: '3', label: 'Last 3M' },
              { key: '6', label: 'Last 6M' },
              { key: 'all', label: 'All Time' },
            ]}
            activeTab={range}
            onTabChange={(k) => setRange(k as RangeFilter)}
          />

          {/* Monthly Spend Trend */}
          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <View style={styles.trendHeader}>
              <View style={styles.flexOne}>
                <AppText variant="h3" weight="bold">
                  Monthly Spend Trend
                </AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  Period Spend: {formatCurrency(periodSpend)}
                </AppText>
              </View>
            </View>

            {!hasSpendActivity ? (
              <View style={styles.emptyChart}>
                <AppText variant="bodySmall" color={colors.text.muted} style={styles.emptyText}>
                  No delivered order spend recorded in this window yet.
                </AppText>
                <PrimaryButton
                  title="Explore Marketplace"
                  size="sm"
                  onPress={() => router.push('/marketplace')}
                />
              </View>
            ) : (
              <View style={styles.chartRows}>
                {spendSeries.map((pt) => {
                  const val = Number(pt.spent || 0);
                  const pct = val > 0 ? Math.max(6, Math.round((val / maxSpend) * 100)) : 0;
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
                        {pct > 0 ? (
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
                        ) : null}
                      </View>
                      <AppText
                        variant="caption"
                        weight="bold"
                        tabularNums
                        numberOfLines={1}
                        style={styles.valLabel}
                      >
                        {formatCurrency(val)}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            )}
          </AppCard>

          <View style={styles.actionsRow}>
            <SecondaryButton
              title="View Orders"
              style={styles.flexOne}
              onPress={() => router.push('/(tabs)/orders')}
            />
            <PrimaryButton
              title="Browse Produce"
              style={styles.flexOne}
              onPress={() => router.push('/marketplace')}
            />
          </View>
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
    gap: 6,
  },
  kpiHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionCard: {
    gap: 12,
  },
  trendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  emptyChart: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  emptyText: {
    textAlign: 'center',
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
    width: 44,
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
    width: 82,
    textAlign: 'right',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flexOne: {
    flex: 1,
  },
});
