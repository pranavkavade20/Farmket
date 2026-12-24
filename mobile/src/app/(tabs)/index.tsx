import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Dimensions,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  AppText,
  AppCard,
  AppButton,
  AppHeader,
  AppProductCard,
  CategoryCard,
  ProductCardSkeleton,
  FarmketCropRowCard,
  SearchBar,
  Avatar,
  SectionHeader,
  ErrorState,
  LoadingState,
} from '../../components/ui';
import FarmerDashboardScreen from './farmer-dashboard';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import { useTheme } from '../../context/ThemeContext';
import {
  fetchFeaturedProducts,
  fetchProducts,
  fetchCategories,
  Product,
} from '../../api/products';
import { fetchUpcomingHarvests } from '../../api/crops';
import { normalizeApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useI18n } from '../../i18n/I18nContext';
import { getCropStageLabel } from '../../i18n/labels';
import { useRequireAuth } from '../../components/auth/AuthGateModal';
import { FarmketLogo } from '../../components/illustrations/FarmketLogo';
import { FarmBannerSvg } from '../../components/illustrations/FarmBannerSvg';
import { formatDate } from '../../utils/format';
import {
  ArrowRight,
  Calendar,
  MessageSquare,
  Package,
  Newspaper,
  Users,
  Compass,
} from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function RoleHomeScreen() {
  const { user, authStatus } = useAuth();
  const { t } = useI18n();

  if (authStatus === 'initializing') {
    return <LoadingState message={t('marketplace.loadingFarmket')} />;
  }

  if (user?.user_type === 'farmer') {
    return <FarmerDashboardScreen />;
  }

  return <BuyerHomeContent />;
}

function BuyerHomeContent() {
  const router = useRouter();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { colors, radius, shadows } = useTheme();
  const { t, locale } = useI18n();
  const { requireAuth, AuthGateModalComponent } = useRequireAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');

  const {
    data: categories = [],
    isLoading: loadingCategories,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const {
    data: featuredProducts = [],
    isLoading: loadingFeatured,
    isError: errorFeatured,
    refetch: refetchFeatured,
  } = useQuery({
    queryKey: ['products', 'home-featured'],
    queryFn: async () => {
      const featured = await fetchFeaturedProducts();
      if (featured.length > 0) return featured;
      const fallbackList = await fetchProducts({ limit: 8 });
      return fallbackList.results || [];
    },
  });

  const {
    data: upcomingHarvests = [],
    refetch: refetchHarvests,
  } = useQuery({
    queryKey: ['upcoming-harvests'],
    queryFn: fetchUpcomingHarvests,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refetchCategories(),
      refetchFeatured(),
      refetchHarvests(),
    ]);
    setRefreshing(false);
  }, [refetchCategories, refetchFeatured, refetchHarvests]);

  const displayName = user?.first_name || user?.username || '';
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('marketplace.greetingMorning');
    if (hour < 17) return t('marketplace.greetingAfternoon');
    return t('marketplace.greetingEvening');
  };

  const handleAddToCart = async (product: Product) => {
    if (
      !requireAuth(
        t('marketplace.addToCart'),
        t('marketplace.addToCartGateDesc')
      )
    ) {
      return;
    }
    try {
      await addToCart(product.id, Math.max(1, product.minimum_order || 1));
      Alert.alert(
        t('marketplace.addedToBasketTitle'),
        t('marketplace.addedToBasketShort', { name: product.name })
      );
    } catch (err: unknown) {
      Alert.alert(
        t('marketplace.cartNoticeTitle'),
        normalizeApiError(err, t('marketplace.addToCartFail'))
      );
    }
  };

  const handleSearchSubmit = () => {
    const trimmed = searchDraft.trim();
    router.push({
      pathname: '/(tabs)/search',
      params: trimmed ? { search: trimmed } : undefined,
    } as any);
  };

  const formatCropStage = (stage: string): string => {
    if (stage === 'NEAR_HARVEST' || stage === 'HARVESTED') return t('marketplace.stageHarvestReady');
    return getCropStageLabel(t, stage || 'GROWING');
  };

  const popularProducts = featuredProducts.slice(0, 4);

  return (
    <View style={[styles.container, { backgroundColor: colors.background.main }]}>
      <AppHeader
        leftElement={
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/(tabs)')}
            accessibilityRole="button"
            accessibilityLabel={t('marketplace.farmketHomeAria')}
          >
            <FarmketLogo size={28} wordmarkSize="md" />
          </TouchableOpacity>
        }
        includeSafeTop
        rightActions={
          <TopBarActions
            showCart
            showNotifications
            rightExtra={
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/profile')}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={t('marketplace.viewProfileAria')}
                style={[
                  styles.avatarRing,
                  {
                    borderColor: user
                      ? colors.brand.primary
                      : colors.border.subtle,
                  },
                ]}
              >
                <Avatar
                  src={user?.profile_picture}
                  name={displayName || t('common.guest')}
                  size={32}
                />
              </TouchableOpacity>
            }
          />
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.brand.primary]}
            tintColor={colors.brand.primary}
          />
        }
      >
        {/* Search Bar */}
        <View style={styles.searchWrap}>
          <SearchBar
            value={searchDraft}
            onChangeText={setSearchDraft}
            onSubmit={handleSearchSubmit}
            onFilterPress={() => router.push('/(tabs)/search')}
            placeholder={t('marketplace.searchPlaceholderSimple')}
          />
        </View>

        {/* Hero Banner */}
        <View
          style={[
            styles.heroCard,
            {
              borderRadius: radius.xl,
              backgroundColor: colors.brand.deep,
            },
            shadows.sm,
          ]}
        >
          <View style={styles.heroSvgBackground}>
            <FarmBannerSvg
              width={SCREEN_WIDTH - 32}
              height={162}
              variant="homeHero"
            />
          </View>

          <View style={styles.heroContent}>
            <View style={styles.heroTextCol}>
              <View
                style={[
                  styles.heroPill,
                  {
                    backgroundColor: colors.brand.primary,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <AppText
                  variant="label"
                  weight="bold"
                  color={colors.text.onPrimary}
                  style={{ fontSize: 10 }}
                >
                  {t('marketplace.directFromFarmers')}
                </AppText>
              </View>

              <AppText
                variant="caption"
                weight="medium"
                color="rgba(255,255,255,0.88)"
                style={{ marginTop: 6 }}
              >
                {getGreeting()}
                {displayName ? `, ${displayName}` : ''}
              </AppText>

              <AppText
                variant="h2"
                weight="bold"
                color="#FFFFFF"
                style={styles.heroHeadline}
              >
                {t('marketplace.homeHeroHeadline')}
              </AppText>

              <TouchableOpacity
                style={[
                  styles.heroCtaBtn,
                  { borderRadius: radius.pill },
                ]}
                onPress={() => router.push('/(tabs)/search')}
                activeOpacity={0.85}
              >
                <AppText
                  variant="caption"
                  weight="bold"
                  color={colors.brand.deep}
                >
                  {t('common.shopNow')}
                </AppText>
                <ArrowRight
                  size={14}
                  color={colors.brand.deep}
                  strokeWidth={2.4}
                  style={{ marginLeft: 5 }}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={styles.quickActionItem}
            activeOpacity={0.8}
            onPress={() => router.push('/(tabs)/search')}
          >
            <View
              style={[
                styles.quickActionIconBox,
                {
                  backgroundColor: colors.semantic.primaryContainer,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <Compass size={20} color={colors.brand.text} strokeWidth={2.2} />
            </View>
            <AppText
              variant="caption"
              weight="semibold"
              align="center"
              style={styles.quickActionLabel}
            >
              {t('common.explore')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionItem}
            activeOpacity={0.8}
            onPress={() => router.push('/prebookings' as any)}
          >
            <View
              style={[
                styles.quickActionIconBox,
                {
                  backgroundColor: colors.status.warningMuted,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <Calendar
                size={20}
                color={colors.status.warningText}
                strokeWidth={2.2}
              />
            </View>
            <AppText
              variant="caption"
              weight="semibold"
              align="center"
              style={styles.quickActionLabel}
            >
              {t('marketplace.preBooksShort')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionItem}
            activeOpacity={0.8}
            onPress={() => router.push('/feed' as any)}
          >
            <View
              style={[
                styles.quickActionIconBox,
                {
                  backgroundColor: colors.status.infoMuted,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <Newspaper
                size={20}
                color={colors.status.infoText}
                strokeWidth={2.2}
              />
            </View>
            <AppText
              variant="caption"
              weight="semibold"
              align="center"
              style={styles.quickActionLabel}
            >
              {t('marketplace.farmFeed')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionItem}
            activeOpacity={0.8}
            onPress={() => router.push('/(tabs)/orders')}
          >
            <View
              style={[
                styles.quickActionIconBox,
                {
                  backgroundColor: colors.accent.purpleLight,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <Package size={20} color={colors.accent.purple} strokeWidth={2.2} />
            </View>
            <AppText
              variant="caption"
              weight="semibold"
              align="center"
              style={styles.quickActionLabel}
            >
              {t('nav.orders')}
            </AppText>
          </TouchableOpacity>
        </View>

        {/* Popular Products 2-Column Grid */}
        <View style={styles.sectionBlock}>
          <SectionHeader
            title={t('marketplace.popularProducts')}
            actionTitle={t('common.seeAll')}
            onAction={() => router.push('/(tabs)/search')}
            style={{ marginTop: 8 }}
          />

          {loadingFeatured && !refreshing ? (
            <View style={styles.productGrid}>
              {[1, 2].map((i) => (
                <View key={i} style={styles.gridCol}>
                  <ProductCardSkeleton layout="vertical" />
                </View>
              ))}
            </View>
          ) : errorFeatured ? (
            <ErrorState
              title={t('marketplace.couldNotLoadProduce')}
              description={t('marketplace.retryLoadProduceDesc')}
              onRetry={refetchFeatured}
              style={{ paddingVertical: 16 }}
            />
          ) : popularProducts.length === 0 ? (
            <AppCard variant="flat" padding="lg">
              <AppText variant="bodySmall" color={colors.text.secondary} align="center">
                {t('marketplace.noFeaturedProduce')}
              </AppText>
            </AppCard>
          ) : (
            <View style={styles.productGrid}>
              {popularProducts.map((product) => (
                <View key={product.id} style={styles.gridCol}>
                  <AppProductCard
                    product={product}
                    layout="grid"
                    onPress={() => router.push(`/product/${product.id}` as any)}
                    onQuickAdd={handleAddToCart}
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Categories */}
        {categories.length > 0 || loadingCategories ? (
          <View style={styles.sectionBlock}>
            <SectionHeader
              title={t('marketplace.popularCategories')}
              actionTitle={t('common.seeAll')}
              onAction={() => router.push('/(tabs)/search')}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoriesScroll}
            >
              {categories.map((cat) => (
                <View key={cat.id} style={{ marginRight: 10 }}>
                  <CategoryCard
                    name={cat.name}
                    slug={cat.slug}
                    onPress={() =>
                      router.push({
                        pathname: '/(tabs)/search',
                        params: { category: cat.slug },
                      } as any)
                    }
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Crop Growth Tracking */}
        {upcomingHarvests.length > 0 && (
          <View style={styles.sectionBlock}>
            <SectionHeader
              title={t('marketplace.cropGrowthTracking')}
              actionTitle={t('common.viewDetails')}
              onAction={() =>
                router.push({
                  pathname: '/(tabs)/search',
                  params: { prebookable: 'true' },
                } as any)
              }
            />

            {upcomingHarvests.slice(0, 3).map((crop) => (
              <FarmketCropRowCard
                key={crop.id}
                id={crop.id}
                name={
                  crop.crop_name || crop.product_details?.name || t('marketplace.growingCropDefault')
                }
                stage={formatCropStage(crop.stage)}
                expectedDate={formatDate(crop.expected_harvest_date, locale)}
                progress={crop.progress}
                onPress={() => {
                  if (crop.product) {
                    router.push(`/product/${crop.product}` as any);
                  }
                }}
              />
            ))}
          </View>
        )}

        {/* Farm Community Card */}
        <View style={[styles.sectionBlock, { marginTop: 18 }]}>
          <AppCard variant="elevated" padding="lg" borderRadius={radius.lg}>
            <View style={styles.communityRow}>
              <View
                style={[
                  styles.communityIcon,
                  { backgroundColor: colors.semantic.primaryContainer },
                ]}
              >
                <Users size={22} color={colors.brand.text} />
              </View>
              <View style={{ flex: 1, marginLeft: 12, marginRight: 10 }}>
                <AppText variant="body" weight="bold">
                  {t('marketplace.yourFarmCommunity')}
                </AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  {t('marketplace.communityDesc')}
                </AppText>
              </View>
              <AppButton
                title={t('marketplace.joinFeed')}
                size="sm"
                variant="primary"
                onPress={() => router.push('/feed' as any)}
              />
            </View>
          </AppCard>
        </View>

        {/* Direct Chat Banner */}
        <View style={[styles.sectionBlock, { marginTop: 12 }]}>
          <AppCard
            variant="flat"
            padding="md"
            borderRadius={radius.lg}
            onPress={() => router.push('/(tabs)/chat')}
          >
            <View style={styles.communityRow}>
              <MessageSquare size={18} color={colors.brand.text} />
              <AppText
                variant="bodySmall"
                weight="semibold"
                style={{ flex: 1, marginLeft: 10 }}
              >
                {t('marketplace.messageFarmersBanner')}
              </AppText>
              <ArrowRight size={16} color={colors.brand.text} />
            </View>
          </AppCard>
        </View>
      </ScrollView>

      {AuthGateModalComponent}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  avatarRing: {
    padding: 2,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  scrollContent: {
    paddingTop: 14,
    paddingBottom: 32,
  },
  searchWrap: {
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  heroCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    overflow: 'hidden',
    height: 162,
    position: 'relative',
  },
  heroSvgBackground: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    zIndex: 2,
  },
  heroTextCol: {
    maxWidth: '72%',
  },
  heroPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  heroHeadline: {
    fontSize: 19,
    lineHeight: 24,
    marginTop: 4,
  },
  heroCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 10,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  quickActionItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
  },
  quickActionIconBox: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickActionLabel: {
    fontSize: 11,
  },
  sectionBlock: {
    paddingHorizontal: 16,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  gridCol: {
    width: '48.4%',
  },
  categoriesScroll: {
    paddingVertical: 4,
  },
  communityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  communityIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
