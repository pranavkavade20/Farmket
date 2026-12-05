import React, { useMemo } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  CalendarClock,
  ClipboardList,
  Compass,
  IndianRupee,
  Newspaper,
  Package,
  PlusCircle,
  Sprout,
  Store,
} from 'lucide-react-native';
import { fetchFarmerAnalytics } from '../../api/analytics';
import { getDashboardStatsApi } from '../../api/auth';
import { fetchCrops, fetchReservations } from '../../api/crops';
import { fetchOrders } from '../../api/orders';
import { fetchProducts } from '../../api/products';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  LoadingState,
  OrderCard,
  PrimaryButton,
  SectionHeader,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency } from '../../utils/format';

export default function FarmerDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const isFarmer = user?.user_type === 'farmer';

  const {
    data: stats,
    isLoading: loadingStats,
    refetch: refetchStats,
    isRefetching: refetchingStats,
  } = useQuery({
    queryKey: ['farmer-dashboard-stats', user?.id],
    queryFn: getDashboardStatsApi,
    enabled: Boolean(user && isFarmer),
  });

  const { data: analytics } = useQuery({
    queryKey: ['farmer-analytics-summary', user?.id],
    queryFn: fetchFarmerAnalytics,
    enabled: Boolean(user && isFarmer),
  });

  const { data: orders = [], refetch: refetchOrders } = useQuery({
    queryKey: ['orders', user?.id, 'farmer'],
    queryFn: fetchOrders,
    enabled: Boolean(user && isFarmer),
  });

  const { data: productsRes, refetch: refetchProducts } = useQuery({
    queryKey: ['farmer-products-preview', user?.id],
    queryFn: () => fetchProducts({ farmer: user?.id, limit: 50 }),
    enabled: Boolean(user && isFarmer),
  });

  const { data: cropsRes, refetch: refetchCrops } = useQuery({
    queryKey: ['farmer-crops-preview', user?.id],
    queryFn: () => fetchCrops({ farmer: user?.id }),
    enabled: Boolean(user && isFarmer),
  });

  const { data: reservations = [], refetch: refetchRes } = useQuery({
    queryKey: ['farmer-reservations-preview', user?.id],
    queryFn: fetchReservations,
    enabled: Boolean(user && isFarmer),
  });

  const products = useMemo(() => productsRes?.results ?? [], [productsRes]);
  const crops = useMemo(() => cropsRes?.results ?? [], [cropsRes]);
  const pendingReservations = useMemo(
    () =>
      reservations.filter(
        (r) => (r.reservation_status || '').toUpperCase() === 'PENDING'
      ),
    [reservations]
  );

  const pendingOrdersCount = useMemo(() => {
    if (stats?.pending_orders !== undefined) return stats.pending_orders;
    return orders.filter((o) => (o.status || '').toLowerCase() === 'pending').length;
  }, [stats, orders]);

  const activeProductsCount = useMemo(
    () => products.filter((p) => p.is_available).length,
    [products]
  );

  const totalRevenue =
    analytics?.kpis?.total_revenue ?? stats?.total_revenue ?? 0;

  const handleRefresh = async () => {
    await Promise.all([
      refetchStats(),
      refetchOrders(),
      refetchProducts(),
      refetchCrops(),
      refetchRes(),
    ]);
  };

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Farm Dashboard" includeSafeTop />
        <EmptyState
          icon={<Sprout size={36} color={colors.brand.text} />}
          title="Farmer Workspace Only"
          description="Sign in with a Farmer account to manage produce, crop stages, and buyer orders."
          actionTitle={user ? 'Go to Buyer Home' : 'Sign In'}
          onAction={() => router.replace(user ? '/(tabs)' : '/(auth)/login')}
        />
      </View>
    );
  }

  const displayName =
    user.full_name ||
    `${user.first_name || ''} ${user.last_name || ''}`.trim() ||
    user.username ||
    'Grower';

  const quickOps = [
    {
      id: 'products',
      label: 'My Products',
      route: '/(tabs)/farmer-products',
      icon: <Package size={20} color={colors.brand.text} />,
    },
    {
      id: 'add-product',
      label: 'Add Produce',
      route: '/farmer/product-form',
      icon: <PlusCircle size={20} color={colors.brand.text} />,
    },
    {
      id: 'crops',
      label: 'Live Crops',
      route: '/farmer/crops',
      icon: <Sprout size={20} color={colors.brand.text} />,
    },
    {
      id: 'prebookings',
      label: 'Pre-Bookings',
      route: '/prebookings',
      icon: <CalendarClock size={20} color={colors.brand.text} />,
    },
    {
      id: 'analytics',
      label: 'Analytics',
      route: '/farmer/analytics',
      icon: <BarChart3 size={20} color={colors.brand.text} />,
    },
    {
      id: 'posts',
      label: 'My Posts',
      route: '/farmer/posts',
      icon: <Newspaper size={20} color={colors.brand.text} />,
    },
    {
      id: 'feed',
      label: 'Farm Feed',
      route: '/feed',
      icon: <Store size={20} color={colors.brand.text} />,
    },
    {
      id: 'marketplace',
      label: 'Marketplace',
      route: '/marketplace',
      icon: <Compass size={20} color={colors.brand.text} />,
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title="Farm Workspace"
        subtitle={`Welcome back, ${displayName}`}
        includeSafeTop
        rightActions={<TopBarActions showCart={false} showNotifications />}
      />

      {loadingStats && !stats && products.length === 0 ? (
        <LoadingState message="Loading farm command center..." />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 92 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refetchingStats}
              onRefresh={handleRefresh}
              tintColor={colors.brand.primary}
            />
          }
        >
          {/* Farmer Hero Card */}
          <View
            style={[
              styles.heroBanner,
              {
                backgroundColor: colors.brand.deep,
                borderRadius: radius.xl,
              },
            ]}
          >
            <View style={styles.heroTopRow}>
              <AppBadge label="Verified Farmer" variant="brand" size="xs" />
              <TouchableOpacity onPress={() => router.push(`/farmer/${user.id}`)}>
                <AppText variant="label" color="#FFFFFF" weight="semibold">
                  View Storefront →
                </AppText>
              </TouchableOpacity>
            </View>

            <AppText variant="h2" weight="bold" color="#FFFFFF">
              Harvest Operations & Orders
            </AppText>
            <AppText variant="bodySmall" color="rgba(255,255,255,0.85)">
              {activeProductsCount} active produce listings • {crops.length} live crop cycles
            </AppText>

            <View style={styles.heroActions}>
              <PrimaryButton
                title="Add New Produce"
                size="md"
                leftIcon={<PlusCircle size={16} color={colors.text.onPrimary} />}
                onPress={() => router.push('/farmer/product-form')}
                style={styles.flexOne}
              />
              <TouchableOpacity
                onPress={() => router.push('/farmer/add-crop')}
                style={[
                  styles.heroSecondaryBtn,
                  {
                    borderColor: 'rgba(255,255,255,0.35)',
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    borderRadius: radius.full,
                  },
                ]}
              >
                <AppText variant="label" color="#FFFFFF" weight="bold">
                  + Track Crop
                </AppText>
              </TouchableOpacity>
            </View>
          </View>

          {/* 4 KPI Cards (Symmetric 2x2 Grid) */}
          <View style={styles.kpiGrid}>
            <View style={styles.kpiRow}>
              <AppCard
                variant="elevated"
                padding="md"
                style={styles.kpiCard}
                onPress={() => router.push('/farmer/analytics')}
              >
                <View style={styles.kpiHead}>
                  <View
                    style={[
                      styles.kpiIconBadge,
                      { backgroundColor: colors.brand.soft, borderRadius: radius.md },
                    ]}
                  >
                    <IndianRupee size={16} color={colors.brand.text} />
                  </View>
                  <AppText
                    variant="caption"
                    weight="semibold"
                    color={colors.text.secondary}
                    numberOfLines={1}
                    style={styles.flexOne}
                  >
                    Revenue
                  </AppText>
                </View>
                <AppText variant="h2" weight="bold" color={colors.brand.text} tabularNums numberOfLines={1}>
                  {formatCurrency(totalRevenue)}
                </AppText>
                <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                  View analytics →
                </AppText>
              </AppCard>

              <AppCard
                variant="elevated"
                padding="md"
                style={styles.kpiCard}
                onPress={() => router.push('/(tabs)/orders')}
              >
                <View style={styles.kpiHead}>
                  <View
                    style={[
                      styles.kpiIconBadge,
                      { backgroundColor: colors.status.warningMuted, borderRadius: radius.md },
                    ]}
                  >
                    <ClipboardList size={16} color={colors.status.warningText} />
                  </View>
                  <AppText
                    variant="caption"
                    weight="semibold"
                    color={colors.text.secondary}
                    numberOfLines={1}
                    style={styles.flexOne}
                  >
                    Pending Orders
                  </AppText>
                </View>
                <AppText
                  variant="h2"
                  weight="bold"
                  color={colors.status.warningText}
                  tabularNums
                  numberOfLines={1}
                >
                  {pendingOrdersCount}
                </AppText>
                <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                  {orders.length} total orders →
                </AppText>
              </AppCard>
            </View>

            <View style={styles.kpiRow}>
              <AppCard
                variant="elevated"
                padding="md"
                style={styles.kpiCard}
                onPress={() => router.push('/(tabs)/farmer-products')}
              >
                <View style={styles.kpiHead}>
                  <View
                    style={[
                      styles.kpiIconBadge,
                      { backgroundColor: colors.brand.soft, borderRadius: radius.md },
                    ]}
                  >
                    <Package size={16} color={colors.brand.text} />
                  </View>
                  <AppText
                    variant="caption"
                    weight="semibold"
                    color={colors.text.secondary}
                    numberOfLines={1}
                    style={styles.flexOne}
                  >
                    Active Products
                  </AppText>
                </View>
                <AppText variant="h2" weight="bold" tabularNums numberOfLines={1}>
                  {activeProductsCount}
                  <AppText variant="bodySmall" color={colors.text.muted}>
                    /{products.length}
                  </AppText>
                </AppText>
                <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                  Manage stock →
                </AppText>
              </AppCard>

              <AppCard
                variant="elevated"
                padding="md"
                style={styles.kpiCard}
                onPress={() => router.push('/farmer/crops')}
              >
                <View style={styles.kpiHead}>
                  <View
                    style={[
                      styles.kpiIconBadge,
                      { backgroundColor: colors.brand.soft, borderRadius: radius.md },
                    ]}
                  >
                    <Sprout size={16} color={colors.brand.text} />
                  </View>
                  <AppText
                    variant="caption"
                    weight="semibold"
                    color={colors.text.secondary}
                    numberOfLines={1}
                    style={styles.flexOne}
                  >
                    Crop Batches
                  </AppText>
                </View>
                <AppText variant="h2" weight="bold" tabularNums numberOfLines={1}>
                  {crops.length}
                </AppText>
                <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                  Update stages →
                </AppText>
              </AppCard>
            </View>
          </View>

          {/* Pending Pre-Booking Requests Alert */}
          {pendingReservations.length > 0 ? (
            <TouchableOpacity
              onPress={() => router.push('/prebookings')}
              activeOpacity={0.85}
              style={[
                styles.alertCard,
                {
                  backgroundColor: colors.status.warningMuted,
                  borderColor: colors.status.warning,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <CalendarClock size={20} color={colors.status.warningText} />
              <View style={styles.flexOne}>
                <AppText variant="bodySmall" weight="bold" color={colors.status.warningText}>
                  {pendingReservations.length} pending crop pre-booking{' '}
                  {pendingReservations.length === 1 ? 'request' : 'requests'}
                </AppText>
                <AppText variant="caption" color={colors.status.warningText}>
                  Review buyer reservations and confirm expected harvest availability.
                </AppText>
              </View>
              <AppText variant="label" weight="bold" color={colors.status.warningText}>
                Review →
              </AppText>
            </TouchableOpacity>
          ) : null}

          {/* Quick Operations Grid (Symmetric 2x4 Grid) */}
          <View style={styles.opsSection}>
            <SectionHeader title="Quick Operations" subtitle="All farm workflows in one tap" />
            <View style={styles.opsGrid}>
              {[quickOps.slice(0, 4), quickOps.slice(4, 8)].map((row, rowIdx) => (
                <View key={rowIdx} style={styles.opsRow}>
                  {row.map((op) => (
                    <TouchableOpacity
                      key={op.id}
                      onPress={() => router.push(op.route as never)}
                      activeOpacity={0.82}
                      style={[
                        styles.opTile,
                        {
                          backgroundColor: colors.background.surface,
                          borderColor: colors.border.subtle,
                          borderRadius: radius.lg,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.opIconCircle,
                          { backgroundColor: colors.brand.soft, borderRadius: radius.full },
                        ]}
                      >
                        {op.icon}
                      </View>
                      <AppText variant="caption" weight="semibold" align="center" numberOfLines={1}>
                        {op.label}
                      </AppText>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          </View>

          {/* Recent Incoming Orders */}
          <View style={styles.recentSection}>
            <SectionHeader
              title="Recent Incoming Orders"
              subtitle="Tap any order to accept or ship"
              actionTitle="See All"
              onAction={() => router.push('/(tabs)/orders')}
            />

            {orders.length === 0 ? (
              <EmptyState
                icon={<ClipboardList size={30} color={colors.brand.text} />}
                title="No orders yet"
                description="Once buyers order your produce, incoming orders will appear here."
              />
            ) : (
              <View style={styles.ordersStack}>
                {orders.slice(0, 4).map((ord) => (
                  <OrderCard
                    key={ord.id}
                    order={ord}
                    isFarmerView
                    onPress={(o) => router.push(`/order/${o.id}`)}
                  />
                ))}
              </View>
            )}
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
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 16,
  },
  heroBanner: {
    padding: 18,
    gap: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  flexOne: {
    flex: 1,
  },
  heroSecondaryBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    gap: 8,
  },
  kpiHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kpiIconBadge: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
  },
  opsSection: {
    gap: 10,
  },
  opsGrid: {
    gap: 10,
  },
  opsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  opTile: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 82,
  },
  opIconCircle: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentSection: {
    gap: 10,
  },
  ordersStack: {
    gap: 12,
  },
});
