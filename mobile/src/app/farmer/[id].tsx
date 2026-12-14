import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  Leaf,
  MapPin,
  MessageCircle,
  Package,
  Share2,
  ShieldCheck,
  Sprout,
  Star,
} from 'lucide-react-native';
import { getOrCreateConversation } from '../../api/chat';
import { fetchCrops } from '../../api/crops';
import { fetchFarmerProfile, saveFarmer, unsaveFarmer } from '../../api/farmers';
import { fetchProducts, Product } from '../../api/products';
import { AuthGateModal } from '../../components/auth/AuthGateModal';
import {
  AppBadge,
  AppCard,
  AppCropCard,
  AppHeader,
  AppProductCard,
  AppText,
  Avatar,
  EmptyState,
  ErrorState,
  HeaderIconButton,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useTheme } from '../../context/ThemeContext';

type FarmTab = 'produce' | 'crops' | 'about';

export default function FarmerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();
  const { addToCart } = useCart();

  const [activeTab, setActiveTab] = useState<FarmTab>('produce');
  const [messaging, setMessaging] = useState(false);
  const [savingFarm, setSavingFarm] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const {
    data: farmer,
    isLoading: loadingFarmer,
    isError: farmerError,
    refetch: refetchFarmer,
    isRefetching,
  } = useQuery({
    queryKey: ['farmer-profile', id],
    queryFn: () => fetchFarmerProfile(id!),
    enabled: Boolean(id),
  });

  const farmerUserId = farmer?.user?.id || (id ? Number(id) : undefined);

  const { data: productsRes, refetch: refetchProducts } = useQuery({
    queryKey: ['farmer-store-products', farmerUserId],
    queryFn: () => fetchProducts({ farmer: farmerUserId, limit: 40 }),
    enabled: Boolean(farmerUserId),
  });

  const { data: cropsRes, refetch: refetchCrops } = useQuery({
    queryKey: ['farmer-store-crops', farmerUserId],
    queryFn: () => fetchCrops({ farmer: farmerUserId }),
    enabled: Boolean(farmerUserId),
  });

  const products = useMemo(() => productsRes?.results ?? [], [productsRes]);
  const crops = useMemo(() => cropsRes?.results ?? [], [cropsRes]);

  const handleRefresh = async () => {
    await Promise.all([refetchFarmer(), refetchProducts(), refetchCrops()]);
  };

  if (loadingFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Farm Storefront" showBack />
        <LoadingState message="Loading farm profile..." />
      </View>
    );
  }

  if (farmerError || !farmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="Farm Storefront" showBack />
        <ErrorState
          title="Farmer profile unavailable"
          description="We couldn't load this farm right now. Please try again."
          onRetry={() => refetchFarmer()}
          retrying={isRefetching}
        />
      </View>
    );
  }

  const fullName = farmer.user?.first_name
    ? `${farmer.user.first_name} ${farmer.user.last_name || ''}`.trim()
    : farmer.user?.username || 'Farm Grower';
  const farmTitle = farmer.farm_name || `${fullName}'s Farm`;
  const ratingNumber = Number(farmer.rating || 0);
  const isSelfFarmer = user?.id === farmer.user?.id;
  const isBuyer = user?.user_type === 'buyer';

  const handleToggleSaveFarm = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!isBuyer) return;
    setSavingFarm(true);
    try {
      if (farmer.is_saved) {
        await unsaveFarmer(farmer.id);
        setBannerMsg(`Removed ${farmTitle} from saved farms.`);
      } else {
        await saveFarmer(farmer.id);
        setBannerMsg(`Saved ${farmTitle} to your saved farms.`);
      }
      await queryClient.invalidateQueries({ queryKey: ['farmer-profile', id] });
      await queryClient.invalidateQueries({ queryKey: ['saved-farmers'] });
    } catch {
      setBannerMsg('Unable to update saved farm right now.');
    } finally {
      setSavingFarm(false);
    }
  };

  const handleMessage = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setMessaging(true);
    try {
      const conv = await getOrCreateConversation(farmer.user.id);
      router.push(`/chat/${conv.id}`);
    } catch {
      setBannerMsg('Unable to start chat conversation right now.');
    } finally {
      setMessaging(false);
    }
  };

  const handleShareFarm = async () => {
    try {
      await Share.share({
        message: `Check out ${farmTitle} (${farmer.location || 'Local Farm'}) on Farmket!`,
      });
    } catch {
      // Dismissed
    }
  };

  const handleQuickAdd = async (prod: Product) => {
    if (!prod) return;
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const isPrebook = Boolean(
      !prod.is_prebook_cutoff_reached &&
        (prod.is_prebookable || prod.market_state === 'READY_FOR_PREBOOKING')
    );
    try {
      await addToCart(prod.id, Math.max(1, prod.minimum_order || 1), isPrebook);
      setBannerMsg(
        isPrebook
          ? `Added ${prod.name} pre-booking to your basket.`
          : `Added ${prod.name} to your basket.`
      );
    } catch {
      setBannerMsg('Could not add item to your basket.');
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={farmTitle}
        subtitle={farmer.location || fullName}
        showBack
        rightActions={
          <HeaderIconButton
            icon={<Share2 size={21} color={colors.text.primary} strokeWidth={2} />}
            accessibilityLabel="Share farm"
            onPress={handleShareFarm}
          />
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 32 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand.primary}
          />
        }
      >
        {bannerMsg ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: colors.brand.soft,
                borderColor: colors.brand.primary,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppText variant="bodySmall" color={colors.brand.text} weight="semibold">
              {bannerMsg}
            </AppText>
          </View>
        ) : null}

        {/* Hero Farm Card */}
        <AppCard variant="elevated" padding="lg" style={styles.heroCard}>
          <View style={styles.profileRow}>
            <Avatar
              src={farmer.user?.profile_picture}
              name={fullName}
              size={68}
            />
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <AppText variant="h2" weight="bold" numberOfLines={1} style={styles.flexOne}>
                  {farmTitle}
                </AppText>
                {Boolean(farmer.is_farmer_verified || farmer.user?.is_farmer_verified) ? (
                  <ShieldCheck size={18} color={colors.brand.primary} />
                ) : null}
              </View>

              <AppText variant="bodySmall" color={colors.text.secondary}>
                Managed by {fullName}
              </AppText>

              <View style={styles.metaBadges}>
                {farmer.location ? (
                  <View style={styles.locLine}>
                    <MapPin size={13} color={colors.text.muted} />
                    <AppText variant="caption" color={colors.text.secondary}>
                      {farmer.location}
                    </AppText>
                  </View>
                ) : null}

                {farmer.organic_certified ? (
                  <AppBadge
                    label="Organic (Self-Declared)"
                    variant="organic"
                    size="xs"
                    icon={<Leaf size={11} color={colors.brand.text} />}
                  />
                ) : null}
              </View>
            </View>
          </View>

          {farmer.description ? (
            <AppText variant="bodySmall" color={colors.text.secondary}>
              {farmer.description}
            </AppText>
          ) : null}

          {/* Metrics Strip */}
          <View
            style={[
              styles.statsGrid,
              {
                backgroundColor: colors.background.container,
                borderColor: colors.border.subtle,
                borderRadius: radius.lg,
              },
            ]}
          >
            <View style={styles.statCell}>
              <View style={styles.statValRow}>
                <Star
                  size={14}
                  color={colors.brand.yellow}
                  fill={ratingNumber > 0 ? colors.brand.yellow : 'transparent'}
                />
                <AppText variant="bodyLarge" weight="bold" tabularNums>
                  {ratingNumber > 0 ? ratingNumber.toFixed(1) : 'New'}
                </AppText>
              </View>
              <AppText variant="caption" color={colors.text.muted}>
                Rating
              </AppText>
            </View>

            <View style={[styles.statDivider, { backgroundColor: colors.border.subtle }]} />

            <View style={styles.statCell}>
              <AppText variant="bodyLarge" weight="bold" tabularNums>
                {products.length}
              </AppText>
              <AppText variant="caption" color={colors.text.muted}>
                Produce
              </AppText>
            </View>

            <View style={[styles.statDivider, { backgroundColor: colors.border.subtle }]} />

            <View style={styles.statCell}>
              <AppText variant="bodyLarge" weight="bold" tabularNums>
                {farmer.total_sales || 0}
              </AppText>
              <AppText variant="caption" color={colors.text.muted}>
                Sales
              </AppText>
            </View>

            <View style={[styles.statDivider, { backgroundColor: colors.border.subtle }]} />

            <View style={styles.statCell}>
              <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
                {farmer.farm_size || '—'}
              </AppText>
              <AppText variant="caption" color={colors.text.muted}>
                Farm Size
              </AppText>
            </View>
          </View>

          <View style={styles.ctaRow}>
            {isSelfFarmer ? (
              <PrimaryButton
                title="Edit Farm Profile"
                fullWidth
                onPress={() => router.push('/edit-profile')}
              />
            ) : (
              <>
                <PrimaryButton
                  title="Message Farmer"
                  loading={messaging}
                  leftIcon={<MessageCircle size={17} color={colors.text.onPrimary} />}
                  onPress={handleMessage}
                  style={styles.flexOne}
                />
                {!user || isBuyer ? (
                  <SecondaryButton
                    title={farmer.is_saved ? 'Saved' : 'Save Farm'}
                    loading={savingFarm}
                    leftIcon={
                      <Bookmark
                        size={17}
                        color={colors.brand.text}
                        fill={farmer.is_saved ? colors.brand.text : 'transparent'}
                      />
                    }
                    onPress={handleToggleSaveFarm}
                    style={styles.flexOne}
                  />
                ) : (
                  <SecondaryButton
                    title="Share Farm"
                    leftIcon={<Share2 size={17} color={colors.brand.text} />}
                    onPress={handleShareFarm}
                    style={styles.flexOne}
                  />
                )}
              </>
            )}
          </View>
        </AppCard>

        {/* Tab Selector */}
        <SegmentedControl
          tabs={[
            { key: 'produce', label: 'Produce', count: products.length },
            { key: 'crops', label: 'Live Crops', count: crops.length },
            { key: 'about', label: 'About Farm' },
          ]}
          activeTab={activeTab}
          onTabChange={(key) => setActiveTab(key as FarmTab)}
        />

        {activeTab === 'produce' ? (
          products.length === 0 ? (
            <EmptyState
              icon={<Package size={32} color={colors.brand.text} />}
              title="No produce listed yet"
              description="This farmer has not published harvest listings yet."
            />
          ) : (
            <View style={styles.listGap}>
              {products.map((item) => (
                <AppProductCard
                  key={item.id}
                  product={item}
                  layout="horizontal"
                  onPress={(prod) => router.push(`/product/${prod.slug || prod.id}`)}
                  onQuickAdd={user?.user_type !== 'farmer' ? handleQuickAdd : undefined}
                />
              ))}
            </View>
          )
        ) : activeTab === 'crops' ? (
          crops.length === 0 ? (
            <EmptyState
              icon={<Sprout size={32} color={colors.brand.text} />}
              title="No active crops tracked"
              description="Live crop lifecycle batches will appear here once planted."
            />
          ) : (
            <View style={styles.listGap}>
              {crops.map((crop) => (
                <AppCropCard
                  key={crop.id}
                  crop={crop}
                  onPress={() => {
                    if (crop.product_details?.slug) {
                      router.push(`/product/${crop.product_details.slug}`);
                    } else if (crop.product) {
                      router.push(`/product/${crop.product}`);
                    }
                  }}
                />
              ))}
            </View>
          )
        ) : (
          <AppCard variant="elevated" padding="lg" style={styles.aboutCard}>
            <AppText variant="h3" weight="bold">
              Farm Details & Verification
            </AppText>

            <View style={styles.detailRow}>
              <AppText variant="bodySmall" color={colors.text.muted}>
                Grower
              </AppText>
              <AppText variant="bodySmall" weight="semibold">
                {fullName}
              </AppText>
            </View>

            <View style={styles.detailRow}>
              <AppText variant="bodySmall" color={colors.text.muted}>
                Location
              </AppText>
              <AppText variant="bodySmall" weight="semibold">
                {farmer.location || 'Verified Regional Farm'}
              </AppText>
            </View>

            <View style={styles.detailRow}>
              <AppText variant="bodySmall" color={colors.text.muted}>
                Farm Area
              </AppText>
              <AppText variant="bodySmall" weight="semibold">
                {farmer.farm_size || 'Family-owned parcel'}
              </AppText>
            </View>

            <View style={styles.detailRow}>
              <AppText variant="bodySmall" color={colors.text.muted}>
                Producer Verification
              </AppText>
              <AppBadge
                label={
                  Boolean(farmer.is_farmer_verified || farmer.user?.is_farmer_verified)
                    ? 'Verified Producer'
                    : farmer.organic_certified
                    ? 'Self-Declared Organic'
                    : 'Standard Listing'
                }
                variant={
                  Boolean(farmer.is_farmer_verified || farmer.user?.is_farmer_verified)
                    ? 'brand'
                    : farmer.organic_certified
                    ? 'organic'
                    : 'neutral'
                }
                size="xs"
              />
            </View>
          </AppCard>
        )}
      </ScrollView>

      <AuthGateModal
        visible={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        description="Sign in to message this farmer or add fresh produce to your basket."
      />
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
  banner: {
    padding: 12,
    borderWidth: 1,
  },
  heroCard: {
    gap: 14,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flexOne: {
    flex: 1,
  },
  metaBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  locLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 1,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  statValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statDivider: {
    width: 1,
    height: 28,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  listGap: {
    gap: 12,
  },
  aboutCard: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
});
