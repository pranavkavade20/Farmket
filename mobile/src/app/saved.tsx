import React, { useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, MapPin, ShieldCheck, Star, Store, Trash2 } from 'lucide-react-native';
import {
  fetchSavedFarmers,
  unsaveFarmer,
  type FarmerProfile,
} from '../api/farmers';
import {
  fetchSavedProducts,
  unsaveProduct,
  type Product,
} from '../api/products';
import { TopBarActions } from '../components/navigation/TopBarActions';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppProductCard,
  AppText,
  Avatar,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { normalizeApiError } from '../api/client';

type SavedTab = 'produce' | 'farms';

export default function SavedItemsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { t } = useI18n();

  const [activeTab, setActiveTab] = useState<SavedTab>('produce');
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [removingFarmId, setRemovingFarmId] = useState<number | null>(null);

  const isBuyer = user?.user_type === 'buyer';

  const {
    data: savedProductsData,
    isLoading: loadingProducts,
    isError: productsError,
    refetch: refetchProducts,
    isRefetching: refetchingProducts,
    fetchNextPage: fetchNextProducts,
    hasNextPage: hasNextProducts,
    isFetchingNextPage: fetchingNextProducts,
  } = useInfiniteQuery({
    queryKey: ['saved-products', user?.id],
    queryFn: ({ pageParam }) => fetchSavedProducts(pageParam as number),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => (lastPage.next ? allPages.length + 1 : undefined),
    enabled: Boolean(isBuyer),
  });

  const {
    data: savedFarmersData,
    isLoading: loadingFarmers,
    isError: farmersError,
    refetch: refetchFarmers,
    isRefetching: refetchingFarmers,
    fetchNextPage: fetchNextFarmers,
    hasNextPage: hasNextFarmers,
    isFetchingNextPage: fetchingNextFarmers,
  } = useInfiniteQuery({
    queryKey: ['saved-farmers', user?.id],
    queryFn: ({ pageParam }) => fetchSavedFarmers(pageParam as number),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => (lastPage.next ? allPages.length + 1 : undefined),
    enabled: Boolean(isBuyer),
  });

  const products = useMemo(
    () => savedProductsData?.pages.flatMap((p) => p.results) ?? [],
    [savedProductsData]
  );
  const farms = useMemo(
    () => savedFarmersData?.pages.flatMap((p) => p.results) ?? [],
    [savedFarmersData]
  );
  const productCount = savedProductsData?.pages?.[0]?.count ?? products.length;
  const farmCount = savedFarmersData?.pages?.[0]?.count ?? farms.length;

  if (!user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('saved.mobileTitle')} showBack includeSafeTop />
        <EmptyState
          icon={<Bookmark size={36} color={colors.brand.text} />}
          title={t('saved.signInTitle')}
          description={t('saved.signInDesc')}
          actionTitle={t('product.signInAction')}
          onAction={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  if (!isBuyer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('saved.mobileTitle')} showBack includeSafeTop />
        <EmptyState
          icon={<Store size={36} color={colors.brand.text} />}
          title={t('saved.buyerFeatureTitle')}
          description={t('saved.buyerFeatureDesc')}
          actionTitle={t('saved.browseMarketplace')}
          onAction={() => router.push('/marketplace')}
        />
      </View>
    );
  }

  const handleUnsaveProduct = async (product: Product) => {
    setBannerMsg(null);
    try {
      await unsaveProduct(product.slug);
      await queryClient.invalidateQueries({ queryKey: ['saved-products'] });
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      await queryClient.invalidateQueries({ queryKey: ['product'] });
      setBannerMsg(t('saved.removeProductToast', { name: product.name }));
    } catch (err) {
      setBannerMsg(normalizeApiError(err, t('saved.removeProductError')));
    }
  };

  const handleQuickAdd = async (product: Product) => {
    setBannerMsg(null);
    try {
      const isPrebook = Boolean(
        !product.is_prebook_cutoff_reached &&
          (product.is_prebookable || product.market_state === 'READY_FOR_PREBOOKING')
      );
      await addToCart(product.id, Math.max(1, product.minimum_order || 1), isPrebook);
      setBannerMsg(t('saved.addedBasketToast', { name: product.name }));
    } catch (err) {
      setBannerMsg(normalizeApiError(err, t('saved.addBasketError')));
    }
  };

  const handleUnsaveFarm = async (farm: FarmerProfile) => {
    setRemovingFarmId(farm.id);
    setBannerMsg(null);
    try {
      await unsaveFarmer(farm.id);
      await queryClient.invalidateQueries({ queryKey: ['saved-farmers'] });
      setBannerMsg(t('saved.removeFarmToast', { name: farm.farm_name }));
    } catch (err) {
      setBannerMsg(normalizeApiError(err, t('saved.removeFarmError')));
    } finally {
      setRemovingFarmId(null);
    }
  };

  const isLoading = activeTab === 'produce' ? loadingProducts : loadingFarmers;
  const isError = activeTab === 'produce' ? productsError : farmersError;
  const isRefetching = activeTab === 'produce' ? refetchingProducts : refetchingFarmers;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={t('saved.mobileTitle')}
        subtitle={t('saved.mobileSubtitle')}
        showBack
        includeSafeTop
        rightActions={<TopBarActions showCart showNotifications />}
      />

      <View style={styles.tabWrap}>
        <SegmentedControl
          tabs={[
            { key: 'produce', label: t('saved.tabProduceShort'), count: productCount },
            { key: 'farms', label: t('saved.tabFarmsShort'), count: farmCount },
          ]}
          activeTab={activeTab}
          onTabChange={(k) => setActiveTab(k as SavedTab)}
        />
      </View>

      {bannerMsg ? (
        <View
          style={[
            styles.banner,
            {
              backgroundColor: colors.brand.soft,
              borderColor: colors.brand.primary,
            },
          ]}
        >
          <AppText variant="bodySmall" color={colors.brand.text} weight="semibold">
            {bannerMsg}
          </AppText>
        </View>
      ) : null}

      {isLoading ? (
        <LoadingState message={t('saved.loadingMobile')} />
      ) : isError ? (
        <ErrorState
          title={t('saved.loadErrorMobileTitle')}
          description={t('saved.loadErrorMobileDesc')}
          onRetry={() => (activeTab === 'produce' ? refetchProducts() : refetchFarmers())}
          retrying={isRefetching}
        />
      ) : activeTab === 'produce' ? (
        products.length === 0 ? (
          <EmptyState
            icon={<Bookmark size={38} color={colors.brand.primary} />}
            title={t('saved.emptyProduceTitle')}
            description={t('saved.emptyProduceMobileDesc')}
            actionTitle={t('cart.exploreMarketplace')}
            onAction={() => router.push('/marketplace')}
          />
        ) : (
          <FlatList<Product>
            data={products}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 16) + 24 },
            ]}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={refetchProducts}
                tintColor={colors.brand.primary}
              />
            }
            renderItem={({ item }) => (
              <AppProductCard
                product={{ ...item, is_saved: true }}
                layout="horizontal"
                onPress={(prod) => router.push(`/product/${prod.id}`)}
                onQuickAdd={handleQuickAdd}
                onToggleFavorite={(prod) => void handleUnsaveProduct(prod)}
              />
            )}
            ListFooterComponent={
              hasNextProducts ? (
                <SecondaryButton
                  title={fetchingNextProducts ? t('common.loading') : t('saved.loadMoreProduce')}
                  onPress={() => fetchNextProducts()}
                  loading={fetchingNextProducts}
                />
              ) : null
            }
          />
        )
      ) : farms.length === 0 ? (
        <EmptyState
          icon={<Store size={38} color={colors.brand.primary} />}
          title={t('saved.emptyFarmsTitle')}
          description={t('saved.emptyFarmsMobileDesc')}
          actionTitle={t('saved.discoverFarms')}
          onAction={() => router.push('/marketplace')}
        />
      ) : (
        <FlatList<FarmerProfile>
          data={farms}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 24 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetchFarmers}
              tintColor={colors.brand.primary}
            />
          }
          renderItem={({ item }) => {
            const ratingNum = Number(item.rating || 0);
            const farmTitle =
              item.farm_name ||
              t('farmerProfile.farmersFarm', { name: item.user?.first_name || item.user?.username || t('marketplace.localFarm') });
            return (
              <AppCard variant="elevated" padding="md" style={styles.farmCard}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => router.push(`/farmer/${item.user?.id || item.id}`)}
                  style={styles.farmRow}
                >
                  <Avatar
                    src={item.user?.profile_picture}
                    name={farmTitle}
                    size={54}
                  />
                  <View style={styles.farmInfo}>
                    <View style={styles.farmTitleRow}>
                      <AppText variant="body" weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {farmTitle}
                      </AppText>
                      {Boolean(item.is_farmer_verified || item.user?.is_farmer_verified) ? (
                        <ShieldCheck size={15} color={colors.brand.primary} />
                      ) : null}
                    </View>
                    {item.location ? (
                      <View style={styles.metaLine}>
                        <MapPin size={12} color={colors.text.muted} />
                        <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                          {item.location}
                        </AppText>
                      </View>
                    ) : null}
                    <View style={styles.metaBadges}>
                      {item.organic_certified ? (
                        <AppBadge label={t('marketplace.organic')} variant="organic" size="xs" />
                      ) : null}
                      {ratingNum > 0 ? (
                        <View style={styles.metaLine}>
                          <Star size={12} color={colors.brand.yellow} fill={colors.brand.yellow} />
                          <AppText variant="caption" weight="bold">
                            {ratingNum.toFixed(1)}
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>

                <View style={styles.farmActions}>
                  <PrimaryButton
                    title={t('saved.viewStorefront')}
                    size="sm"
                    onPress={() => router.push(`/farmer/${item.user?.id || item.id}`)}
                    style={{ flex: 1 }}
                  />
                  <SecondaryButton
                    title={t('common.remove')}
                    size="sm"
                    loading={removingFarmId === item.id}
                    leftIcon={<Trash2 size={14} color={colors.brand.text} />}
                    onPress={() => void handleUnsaveFarm(item)}
                  />
                </View>
              </AppCard>
            );
          }}
          ListFooterComponent={
            hasNextFarmers ? (
              <SecondaryButton
                title={fetchingNextFarmers ? t('common.loading') : t('saved.loadMoreFarms')}
                onPress={() => fetchNextFarmers()}
                loading={fetchingNextFarmers}
              />
            ) : null
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  tabWrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  banner: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  farmCard: {
    gap: 12,
  },
  farmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  farmInfo: {
    flex: 1,
    gap: 4,
  },
  farmTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  farmActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
