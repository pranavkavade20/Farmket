import React, { useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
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
import {
  fetchFarmerProfile,
  saveFarmer,
  unsaveFarmer,
  type FarmerProfile,
} from '../../api/farmers';
import { fetchProducts, type Product } from '../../api/products';
import { AuthGateModal } from '../auth/AuthGateModal';
import {
  AppBadge,
  AppCard,
  AppCropCard,
  AppProductCard,
  AppText,
  Avatar,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
} from '../ui';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';

type FarmTab = 'produce' | 'crops' | 'about';

export interface FarmerStorefrontContentProps {
  farmerId: string;
  farmerData?: FarmerProfile;
  embedded?: boolean;
}

/**
 * Shared Public Farm Storefront body used both on `/farmer/[id]`
 * and inside the Farmer Workspace "Farm Stock" tab.
 */
export function FarmerStorefrontContent({
  farmerId,
  farmerData,
  embedded = false,
}: FarmerStorefrontContentProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { t } = useI18n();

  const [activeTab, setActiveTab] = useState<FarmTab>('produce');
  const [messaging, setMessaging] = useState(false);
  const [savingFarm, setSavingFarm] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const {
    data: queriedFarmer,
    isLoading: loadingFarmer,
    isError: farmerError,
    refetch: refetchFarmer,
    isRefetching,
  } = useQuery({
    queryKey: ['farmer-profile', farmerId],
    queryFn: () => fetchFarmerProfile(farmerId),
    enabled: Boolean(farmerId) && !farmerData,
  });

  const farmer = farmerData ?? queriedFarmer;
  const farmerUserId = farmer?.user?.id || (farmerId ? Number(farmerId) : undefined);

  const { data: productsRes } = useQuery({
    queryKey: ['farmer-store-products', farmerUserId],
    queryFn: () => fetchProducts({ farmer: farmerUserId, limit: 40 }),
    enabled: Boolean(farmerUserId),
  });

  const { data: cropsRes } = useQuery({
    queryKey: ['farmer-store-crops', farmerUserId],
    queryFn: () => fetchCrops({ farmer: farmerUserId }),
    enabled: Boolean(farmerUserId),
  });

  const products = useMemo(() => productsRes?.results ?? [], [productsRes]);
  const crops = useMemo(() => cropsRes?.results ?? [], [cropsRes]);

  if (!farmerData && loadingFarmer) {
    return <LoadingState message={t('farmerProfile.loadingStorefront')} />;
  }

  if (!farmerData && (farmerError || !farmer)) {
    return (
      <ErrorState
        title={t('farmerProfile.unavailableMobileTitle')}
        description={t('farmerProfile.loadErrorMobileDesc')}
        onRetry={() => refetchFarmer()}
        retrying={isRefetching}
      />
    );
  }

  if (!farmer) return null;

  const fullName = farmer.user?.first_name
    ? `${farmer.user.first_name} ${farmer.user.last_name || ''}`.trim()
    : farmer.user?.username || t('farmerProfile.farmGrowerDefault');
  const farmTitle = farmer.farm_name || t('farmerProfile.farmersFarm', { name: fullName });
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
        setBannerMsg(t('farmerProfile.removedFarmToast', { name: farmTitle }));
      } else {
        await saveFarmer(farmer.id);
        setBannerMsg(t('farmerProfile.savedFarmBanner', { name: farmTitle }));
      }
      await queryClient.invalidateQueries({ queryKey: ['farmer-profile', farmerId] });
      await queryClient.invalidateQueries({ queryKey: ['saved-farmers'] });
    } catch {
      setBannerMsg(t('farmerProfile.updateSavedFarmError'));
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
      setBannerMsg(t('product.chatStartError'));
    } finally {
      setMessaging(false);
    }
  };

  const handleShareFarm = async () => {
    try {
      await Share.share({
        message: t('farmerProfile.shareMessage', {
          name: farmTitle,
          location: farmer.location || t('farmerProfile.localFarm'),
        }),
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
          ? t('product.prebookAddedToast', { name: prod.name })
          : t('saved.addedBasketToast', { name: prod.name })
      );
    } catch {
      setBannerMsg(t('saved.addBasketError'));
    }
  };

  return (
    <View style={styles.container}>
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
              {t('farmerProfile.managedBy', { name: fullName })}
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
                  label={t('saved.organicSelfDeclared')}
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
                {ratingNumber > 0 ? ratingNumber.toFixed(1) : t('farmerProfile.statNew')}
              </AppText>
            </View>
            <AppText variant="caption" color={colors.text.muted}>
              {t('farmerProfile.statRating')}
            </AppText>
          </View>

          <View style={[styles.statDivider, { backgroundColor: colors.border.subtle }]} />

          <View style={styles.statCell}>
            <AppText variant="bodyLarge" weight="bold" tabularNums>
              {products.length}
            </AppText>
            <AppText variant="caption" color={colors.text.muted}>
              {t('farmerProfile.statProduce')}
            </AppText>
          </View>

          <View style={[styles.statDivider, { backgroundColor: colors.border.subtle }]} />

          <View style={styles.statCell}>
            <AppText variant="bodyLarge" weight="bold" tabularNums>
              {farmer.total_sales || 0}
            </AppText>
            <AppText variant="caption" color={colors.text.muted}>
              {t('farmerProfile.statSales')}
            </AppText>
          </View>

          <View style={[styles.statDivider, { backgroundColor: colors.border.subtle }]} />

          <View style={styles.statCell}>
            <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
              {farmer.farm_size || '—'}
            </AppText>
            <AppText variant="caption" color={colors.text.muted}>
              {t('farmerProfile.statFarmSize')}
            </AppText>
          </View>
        </View>

        <View style={styles.ctaRow}>
          {isSelfFarmer ? (
            embedded ? (
              <>
                <PrimaryButton
                  title={t('farmerProfile.manageProducts')}
                  size="sm"
                  onPress={() => router.push('/(tabs)/farmer-products')}
                  style={styles.flexOne}
                />
                <SecondaryButton
                  title={t('farmerProfile.shareStorefront')}
                  size="sm"
                  leftIcon={<Share2 size={15} color={colors.brand.text} />}
                  onPress={handleShareFarm}
                  style={styles.flexOne}
                />
              </>
            ) : (
              <PrimaryButton
                title={t('farmerProfile.editFarmProfile')}
                fullWidth
                onPress={() => router.push('/edit-profile')}
              />
            )
          ) : (
            <>
              <PrimaryButton
                title={t('product.messageFarmer')}
                loading={messaging}
                leftIcon={<MessageCircle size={17} color={colors.text.onPrimary} />}
                onPress={handleMessage}
                style={styles.flexOne}
              />
              {!user || isBuyer ? (
                <SecondaryButton
                  title={farmer.is_saved ? t('common.saved') : t('farmerProfile.saveFarmBtn')}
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
                  title={t('farmerProfile.shareFarm')}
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
          { key: 'produce', label: t('farmerProfile.tabProduceShort'), count: products.length },
          { key: 'crops', label: t('farmerProfile.tabLiveCrops'), count: crops.length },
          { key: 'about', label: t('farmerProfile.tabAboutShort') },
        ]}
        activeTab={activeTab}
        onTabChange={(key) => setActiveTab(key as FarmTab)}
      />

      {activeTab === 'produce' ? (
        products.length === 0 ? (
          <EmptyState
            icon={<Package size={32} color={colors.brand.text} />}
            title={t('farmerProfile.noProduceMobileTitle')}
            description={t('farmerProfile.noProduceMobileDesc')}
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
            title={t('farmerProfile.noCropsTitle')}
            description={t('farmerProfile.noCropsDesc')}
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
            {t('farmerProfile.detailsVerification')}
          </AppText>

          <View style={styles.detailRow}>
            <AppText variant="bodySmall" color={colors.text.muted}>
              {t('farmerProfile.detailGrower')}
            </AppText>
            <AppText variant="bodySmall" weight="semibold">
              {fullName}
            </AppText>
          </View>

          <View style={styles.detailRow}>
            <AppText variant="bodySmall" color={colors.text.muted}>
              {t('farmerProfile.detailLocation')}
            </AppText>
            <AppText variant="bodySmall" weight="semibold">
              {farmer.location || t('farmerProfile.verifiedRegionalFarm')}
            </AppText>
          </View>

          <View style={styles.detailRow}>
            <AppText variant="bodySmall" color={colors.text.muted}>
              {t('farmerProfile.detailFarmArea')}
            </AppText>
            <AppText variant="bodySmall" weight="semibold">
              {farmer.farm_size || t('farmerProfile.familyParcel')}
            </AppText>
          </View>

          <View style={styles.detailRow}>
            <AppText variant="bodySmall" color={colors.text.muted}>
              {t('farmerProfile.detailVerification')}
            </AppText>
            <AppBadge
              label={
                Boolean(farmer.is_farmer_verified || farmer.user?.is_farmer_verified)
                  ? t('farmerProfile.verifiedProducerShort')
                  : farmer.organic_certified
                  ? t('farmerProfile.selfDeclaredOrganic')
                  : t('farmerProfile.standardListing')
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

      <AuthGateModal
        visible={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        description={t('farmerProfile.signInMessageGate')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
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
