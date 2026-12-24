import React, { useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  ClipboardList,
  Compass,
  IndianRupee,
  LayoutGrid,
  Menu,
  Newspaper,
  Package,
  PlusCircle,
  Sprout,
  Users,
} from 'lucide-react-native';
import { fetchFarmerAnalytics } from '../../api/analytics';
import { getDashboardStatsApi } from '../../api/auth';
import { fetchCrops, fetchReservations } from '../../api/crops';
import { fetchOrders } from '../../api/orders';
import { fetchProducts } from '../../api/products';
import { FarmerProfileHeader } from '../../components/farmer/FarmerProfileHeader';
import { FarmerStorefrontContent } from '../../components/farmer/FarmerStorefrontContent';
import {
  WorkspaceTabStrip,
  type WorkspaceTabItem,
} from '../../components/farmer/WorkspaceTabStrip';
import { FarmketLogo } from '../../components/illustrations/FarmketLogo';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  HeaderIconButton,
  LoadingState,
  OrderCard,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrency } from '../../utils/format';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type WorkspaceTab = 'overview' | 'orders' | 'farm';

export default function FarmerDashboardScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius, isReduceMotionEnabled } = useTheme();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');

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
  const pausedProductsCount = Math.max(0, products.length - activeProductsCount);

  const totalRevenue =
    analytics?.kpis?.total_revenue ?? stats?.total_revenue ?? 0;

  const handleRefresh = async () => {
    await Promise.all([
      refetchStats(),
      refetchOrders(),
      refetchProducts(),
      refetchCrops(),
      refetchRes(),
      queryClient.invalidateQueries({ queryKey: ['farmer-profile', String(user?.id)] }),
      queryClient.invalidateQueries({ queryKey: ['farmer-store-products', user?.id] }),
      queryClient.invalidateQueries({ queryKey: ['farmer-store-crops', user?.id] }),
    ]);
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    if (!isReduceMotionEnabled) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setActiveTab(tab);
  };

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('farmerDashboard.mobileTitle')} includeSafeTop />
        <EmptyState
          icon={<Sprout size={36} color={colors.brand.text} />}
          title={t('farmerDashboard.farmerOnlyTitle')}
          description={t('farmerDashboard.farmerOnlyDesc')}
          actionTitle={user ? t('farmerDashboard.goToBuyerHome') : t('auth.signInBtn')}
          onAction={() => router.replace(user ? '/(tabs)' : '/(auth)/login')}
        />
      </View>
    );
  }

  const displayName =
    user.full_name ||
    `${user.first_name || ''} ${user.last_name || ''}`.trim() ||
    user.username ||
    t('farmerDashboard.growerFallback');

  const quickOps = [
    {
      id: 'prebookings',
      label: t('farmerDashboard.qaPreBookings'),
      subtitle: t('farmerDashboard.opPreBookingsSub'),
      route: '/prebookings',
      icon: <CalendarClock size={19} color={colors.brand.text} strokeWidth={1.85} />,
    },
    {
      id: 'posts',
      label: t('farmerDashboard.opMyPosts'),
      subtitle: t('farmerDashboard.opMyPostsSub'),
      route: '/farmer/posts',
      icon: <Newspaper size={19} color={colors.brand.text} strokeWidth={1.85} />,
    },
    {
      id: 'feed',
      label: t('farmerDashboard.opFarmFeed'),
      subtitle: t('farmerDashboard.opFarmFeedSub'),
      route: '/feed',
      icon: <Users size={19} color={colors.brand.text} strokeWidth={1.85} />,
    },
    {
      id: 'marketplace',
      label: t('nav.marketplace'),
      subtitle: t('farmerDashboard.opMarketplaceSub'),
      route: '/marketplace',
      icon: <Compass size={19} color={colors.brand.text} strokeWidth={1.85} />,
    },
  ];

  const workspaceTabs: WorkspaceTabItem<WorkspaceTab>[] = [
    {
      key: 'overview',
      label: t('farmerDashboard.tabOverview'),
      icon: (color, active) => (
        <LayoutGrid size={18} color={color} strokeWidth={active ? 2.2 : 1.75} />
      ),
    },
    {
      key: 'orders',
      label: t('farmerDashboard.tabOrders'),
      icon: (color, active) => (
        <ClipboardList size={18} color={color} strokeWidth={active ? 2.2 : 1.75} />
      ),
    },
    {
      key: 'farm',
      label: t('farmerDashboard.tabFarmStock'),
      icon: (color, active) => (
        <Sprout size={18} color={color} strokeWidth={active ? 2.2 : 1.75} />
      ),
    },
  ];

  const isBrandNewWorkspace =
    products.length === 0 && crops.length === 0 && orders.length === 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      {/* Clean Top Navigation Header */}
      <AppHeader
        leftElement={
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/(tabs)')}
            accessibilityRole="button"
            accessibilityLabel={t('farmerDashboard.homeAria')}
          >
            <FarmketLogo size={28} wordmarkSize="md" />
          </TouchableOpacity>
        }
        includeSafeTop
        rightActions={
          <TopBarActions
            showCart={false}
            showNotifications
            onAddPress={() => router.push('/farmer/product-form')}
            addAccessibilityLabel={t('farmerDashboard.addNewProduce')}
            rightExtra={
              <HeaderIconButton
                icon={<Menu size={21} color={colors.text.primary} strokeWidth={1.9} />}
                onPress={() => router.push('/(tabs)/profile')}
                accessibilityLabel={t('farmerDashboard.openSettingsAria')}
              />
            }
          />
        }
      />

      {loadingStats && !stats && products.length === 0 ? (
        <LoadingState message={t('farmerDashboard.loadingCommandCenter')} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 92 }}
          refreshControl={
            <RefreshControl
              refreshing={refetchingStats}
              onRefresh={handleRefresh}
              tintColor={colors.brand.primary}
            />
          }
        >
          {/* Instagram-Inspired Farmer Profile Section */}
          <FarmerProfileHeader
            name={displayName}
            farmName={user.farm_name}
            avatarUri={user.profile_picture}
            isVerified={user.is_verified === true}
            isFarmerVerified={user.is_farmer_verified === true}
            locationText={user.address?.trim() || undefined}
            stats={[
              {
                id: 'products',
                label: t('farmerDashboard.statProducts'),
                value: products.length,
                onPress: () => router.push('/(tabs)/farmer-products'),
              },
              {
                id: 'crops',
                label: t('farmerDashboard.statCrops'),
                value: crops.length,
                onPress: () => router.push('/farmer/crops'),
              },
              {
                id: 'orders',
                label: t('farmerDashboard.statOrders'),
                value: orders.length,
                onPress: () => router.push('/(tabs)/orders'),
              },
            ]}
            primaryActionLabel={t('farmerDashboard.addNewProduce')}
            primaryActionIcon={<PlusCircle size={15} color={colors.text.onPrimary} />}
            onPrimaryAction={() => router.push('/farmer/product-form')}
            secondaryActionLabel={t('farmerDashboard.trackCropBtn')}
            onSecondaryAction={() => router.push('/farmer/add-crop')}
          />

          {/* Horizontal Workspace Navigation Tabs */}
          <WorkspaceTabStrip
            tabs={workspaceTabs}
            activeTab={activeTab}
            onSelect={handleSelectTab}
          />

          {/* Tab Content Area */}
          <View style={styles.contentArea}>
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
                    {t('farmerDashboard.pendingPrebookAlert', {
                      count: pendingReservations.length,
                    })}
                  </AppText>
                  <AppText variant="caption" color={colors.status.warningText}>
                    {t('farmerDashboard.pendingPrebookAlertDesc')}
                  </AppText>
                </View>
                <AppText variant="label" weight="bold" color={colors.status.warningText}>
                  {t('farmerDashboard.reviewArrow')}
                </AppText>
              </TouchableOpacity>
            ) : null}

            {activeTab === 'overview' ? (
              <>
                {/* 4 KPI Cards (Symmetric 2x2 Grid) */}
                <View style={styles.kpiGrid}>
                  <View style={styles.kpiRow}>
                    <AppCard
                      variant="default"
                      padding="md"
                      borderRadius={radius.lg}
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
                          <IndianRupee size={16} color={colors.brand.text} strokeWidth={2} />
                        </View>
                        <AppText
                          variant="caption"
                          weight="semibold"
                          color={colors.text.secondary}
                          numberOfLines={1}
                          style={styles.flexOne}
                        >
                          {t('farmerDashboard.kpiRevenue')}
                        </AppText>
                      </View>
                      <AppText variant="h2" weight="bold" color={colors.brand.text} tabularNums numberOfLines={1}>
                        {formatCurrency(totalRevenue)}
                      </AppText>
                      <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                        {t('farmerDashboard.viewAnalyticsArrow')}
                      </AppText>
                    </AppCard>

                    <AppCard
                      variant="default"
                      padding="md"
                      borderRadius={radius.lg}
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
                          <ClipboardList size={16} color={colors.status.warningText} strokeWidth={2} />
                        </View>
                        <AppText
                          variant="caption"
                          weight="semibold"
                          color={colors.text.secondary}
                          numberOfLines={1}
                          style={styles.flexOne}
                        >
                          {t('farmerDashboard.kpiPendingOrders')}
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
                        {t('farmerDashboard.reviewQueueArrow')}
                      </AppText>
                    </AppCard>
                  </View>

                  <View style={styles.kpiRow}>
                    <AppCard
                      variant="default"
                      padding="md"
                      borderRadius={radius.lg}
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
                          <Package size={16} color={colors.brand.text} strokeWidth={2} />
                        </View>
                        <AppText
                          variant="caption"
                          weight="semibold"
                          color={colors.text.secondary}
                          numberOfLines={1}
                          style={styles.flexOne}
                        >
                          {t('farmerDashboard.liveListings')}
                        </AppText>
                      </View>
                      <AppText variant="h2" weight="bold" tabularNums numberOfLines={1}>
                        {activeProductsCount}
                      </AppText>
                      <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                        {pausedProductsCount > 0
                          ? t('farmerDashboard.pausedManageArrow', {
                              count: pausedProductsCount,
                            })
                          : t('farmerDashboard.manageStockArrow')}
                      </AppText>
                    </AppCard>

                    <AppCard
                      variant="default"
                      padding="md"
                      borderRadius={radius.lg}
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
                          <Sprout size={16} color={colors.brand.text} strokeWidth={2} />
                        </View>
                        <AppText
                          variant="caption"
                          weight="semibold"
                          color={colors.text.secondary}
                          numberOfLines={1}
                          style={styles.flexOne}
                        >
                          {t('farmerDashboard.cropBatches')}
                        </AppText>
                      </View>
                      <AppText variant="h2" weight="bold" tabularNums numberOfLines={1}>
                        {crops.length}
                      </AppText>
                      <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                        {t('farmerDashboard.updateStagesArrow')}
                      </AppText>
                    </AppCard>
                  </View>
                </View>

                {/* Compact Quick Operations Grid (Distinct Secondary Destinations, 2x2) */}
                <View style={styles.opsSection}>
                  <SectionHeader
                    title={t('farmerDashboard.quickOperations')}
                    subtitle={t('farmerDashboard.quickOperationsSub')}
                    style={styles.sectionHeaderCompact}
                  />
                  <View style={styles.opsGrid}>
                    {[quickOps.slice(0, 2), quickOps.slice(2, 4)].map((row, rowIdx) => (
                      <View key={rowIdx} style={styles.opsRow}>
                        {row.map((op) => (
                          <TouchableOpacity
                            key={op.id}
                            onPress={() => router.push(op.route as never)}
                            activeOpacity={0.82}
                            accessibilityRole="button"
                            accessibilityLabel={op.label}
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
                                styles.opIconBadge,
                                { backgroundColor: colors.brand.soft, borderRadius: radius.md },
                              ]}
                            >
                              {op.icon}
                            </View>
                            <View style={styles.flexOne}>
                              <AppText variant="bodySmall" weight="semibold" numberOfLines={1}>
                                {op.label}
                              </AppText>
                              <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                                {op.subtitle}
                              </AppText>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ))}
                  </View>
                </View>

                {/* Recent Incoming Orders */}
                <View style={styles.recentSection}>
                  <SectionHeader
                    title={t('farmerDashboard.recentIncomingOrders')}
                    subtitle={t('farmerDashboard.recentIncomingOrdersSub')}
                    actionTitle={t('common.seeAll')}
                    onAction={() => router.push('/(tabs)/orders')}
                    style={styles.sectionHeaderCompact}
                  />

                  {orders.length === 0 ? (
                    <AppCard
                      variant="default"
                      padding="lg"
                      borderRadius={radius.lg}
                      style={styles.workspaceEmptyCard}
                    >
                      <Image
                        source={require('../../../assets/images/modern_farmer.png')}
                        style={styles.emptyIllustration}
                        contentFit="contain"
                        accessibilityLabel={t('farmerDashboard.emptyIllustrationAria')}
                      />
                      <View style={styles.emptyTextGroup}>
                        <AppText variant="h3" weight="bold" align="center">
                          {isBrandNewWorkspace
                            ? t('farmerDashboard.yourFarmWorkspace')
                            : t('farmerDashboard.noOrdersYet')}
                        </AppText>
                        <AppText
                          variant="bodySmall"
                          color={colors.text.secondary}
                          align="center"
                          style={styles.emptyDescription}
                        >
                          {isBrandNewWorkspace
                            ? t('farmerDashboard.brandNewWorkspaceDesc')
                            : t('farmerDashboard.noOrdersMobileDesc')}
                        </AppText>
                      </View>
                      {products.length === 0 ? (
                        <PrimaryButton
                          title={t('farmerDashboard.addNewProduce')}
                          size="sm"
                          onPress={() => router.push('/farmer/product-form')}
                        />
                      ) : null}
                    </AppCard>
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
              </>
            ) : null}

            {activeTab === 'orders' ? (
              <View style={styles.recentSection}>
                <SectionHeader
                  title={t('farmerDashboard.incomingOrders')}
                  subtitle={`${pendingOrdersCount} ${t('reservations.pending').toLowerCase()} · ${orders.length} ${t('common.all').toLowerCase()}`}
                  actionTitle={t('farmerDashboard.manageAll')}
                  onAction={() => router.push('/(tabs)/orders')}
                  style={styles.sectionHeaderCompact}
                />

                {orders.length === 0 ? (
                  <AppCard
                    variant="default"
                    padding="lg"
                    borderRadius={radius.lg}
                    style={styles.workspaceEmptyCard}
                  >
                    <Image
                      source={require('../../../assets/images/modern_farmer.png')}
                      style={styles.emptyIllustration}
                      contentFit="contain"
                      accessibilityLabel={t('farmerDashboard.emptyIllustrationAria')}
                    />
                    <View style={styles.emptyTextGroup}>
                      <AppText variant="h3" weight="bold" align="center">
                        {t('farmerDashboard.noOrdersYet')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        color={colors.text.secondary}
                        align="center"
                        style={styles.emptyDescription}
                      >
                        {t('farmerDashboard.noOrdersMobileDesc')}
                      </AppText>
                    </View>
                    <SecondaryButton
                      title={t('farmerDashboard.openOrdersTab')}
                      size="sm"
                      onPress={() => router.push('/(tabs)/orders')}
                    />
                  </AppCard>
                ) : (
                  <View style={styles.ordersStack}>
                    {orders.map((ord) => (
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
            ) : null}

            {activeTab === 'farm' ? (
              <FarmerStorefrontContent farmerId={String(user.id)} embedded />
            ) : null}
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
  contentArea: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 16,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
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
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderCompact: {
    marginTop: 4,
    marginBottom: 4,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
  },
  opsSection: {
    gap: 8,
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
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    gap: 10,
    minHeight: 60,
  },
  opIconBadge: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentSection: {
    gap: 10,
  },
  ordersStack: {
    gap: 12,
  },
  workspaceEmptyCard: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 20,
  },
  emptyIllustration: {
    height: 152,
    aspectRatio: 1227 / 1281,
    alignSelf: 'center',
  },
  emptyTextGroup: {
    alignItems: 'center',
    gap: 4,
  },
  emptyDescription: {
    maxWidth: 270,
    lineHeight: 19,
  },
});
