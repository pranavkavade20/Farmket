import React, { useMemo, useState } from 'react';
import {
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeTopInset } from '../../hooks/useSafeTopInset';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  Heart,
  Leaf,
  MapPin,
  MessageCircle,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Star,
} from 'lucide-react-native';
import { getOrCreateConversation } from '../../api/chat';
import { fetchFarmerProfile } from '../../api/farmers';
import {
  createProductReview,
  fetchMandiComparison,
  fetchProductDetail,
  followProduct,
  getProductRatingSummary,
  MandiComparisonResult,
  saveProduct,
  unfollowProduct,
  unsaveProduct,
  waitlistProduct,
} from '../../api/products';
import { AuthGateModal } from '../../components/auth/AuthGateModal';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  Avatar,
  ErrorState,
  FarmketQuantitySelector,
  FarmketTrustBadges,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { getCropStageLabel, getUnitLabel } from '../../i18n/labels';
import { formatCurrency, formatDate } from '../../utils/format';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const safeTopInset = useSafeTopInset();
  const queryClient = useQueryClient();
  const { colors, radius, shadows } = useTheme();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { t, locale } = useI18n();

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState<number | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [waitlistDone, setWaitlistDone] = useState(false);
  const [messagingFarmer, setMessagingFarmer] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);

  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const {
    data: product,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['product', id],
    queryFn: () => fetchProductDetail(id!),
    enabled: Boolean(id),
  });

  const farmerUserId = useMemo(() => {
    if (!product) return null;
    if (typeof product.farmer === 'object' && product.farmer !== null) {
      return product.farmer.id;
    }
    return Number(product.farmer);
  }, [product]);

  const { data: farmerProfile } = useQuery({
    queryKey: ['farmer-profile', farmerUserId],
    queryFn: () => fetchFarmerProfile(farmerUserId!),
    enabled: Boolean(farmerUserId),
  });

  const { data: mandiComparison } = useQuery<MandiComparisonResult>({
    queryKey: ['mandi-comparison', product?.slug],
    queryFn: () => fetchMandiComparison(product!.slug),
    enabled: Boolean(product?.slug),
  });

  const isBuyer = user?.user_type === 'buyer';
  const isFarmerOwner =
    user?.user_type === 'farmer' && farmerUserId !== null && user.id === farmerUserId;

  const minOrder = Math.max(1, product?.minimum_order || 1);
  const selectedQty = quantity ?? minOrder;

  const ratingSummary = useMemo(
    () => (product ? getProductRatingSummary(product) : { rating: null, count: 0 }),
    [product]
  );

  const isPrebookable = useMemo(() => {
    if (!product) return false;
    if (product.is_prebook_cutoff_reached) return false;
    return (
      Boolean(product.is_prebookable) ||
      product.market_state === 'READY_FOR_PREBOOKING' ||
      (product.market_state === 'GROWING' && Number(product.available_quantity || 0) > 0)
    );
  }, [product]);

  const isSoldOut = useMemo(() => {
    if (!product) return false;
    if (isPrebookable) return false;
    return (
      product.market_state === 'SOLD_OUT' ||
      (!product.in_stock && Number(product.stock_quantity || 0) <= 0)
    );
  }, [product, isPrebookable]);

  const maxBuyQty = useMemo(() => {
    if (!product) return 99;
    if (isPrebookable) {
      const reservable = Math.floor(Number(product.available_quantity || 0));
      return reservable > 0 ? reservable : 99;
    }
    const stock = Number(product.stock_quantity || 0);
    return stock > 0 ? stock : 99;
  }, [product, isPrebookable]);

  const requireAuth = (reason: string, action: () => void) => {
    if (!user) {
      setAuthReason(reason);
      setAuthModalOpen(true);
      return;
    }
    action();
  };

  const handleToggleSave = () => {
    if (!product || savingBookmark) return;
    requireAuth(t('product.signInSaveMobile'), async () => {
      if (user?.user_type !== 'buyer') {
        setActionError(t('product.buyerSaveOnly'));
        return;
      }
      setSavingBookmark(true);
      setActionError(null);
      try {
        if (product.is_saved) {
          await unsaveProduct(product.slug);
          setAddedBanner(t('product.removedSavedToast', { name: product.name }));
        } else {
          await saveProduct(product.slug);
          setAddedBanner(t('product.savedMobileBanner', { name: product.name }));
        }
        await queryClient.invalidateQueries({ queryKey: ['product', id] });
        await queryClient.invalidateQueries({ queryKey: ['saved-products'] });
        await queryClient.invalidateQueries({ queryKey: ['products'] });
      } catch {
        setActionError(t('product.saveErrorMobile'));
      } finally {
        setSavingBookmark(false);
      }
    });
  };

  const handleToggleFollow = () => {
    if (!product) return;
    requireAuth(t('product.signInFollowMobile'), async () => {
      try {
        if (product.is_following) {
          await unfollowProduct(product.slug);
        } else {
          await followProduct(product.slug);
        }
        await queryClient.invalidateQueries({ queryKey: ['product', id] });
      } catch {
        setActionError(t('product.followErrorMobile'));
      }
    });
  };

  const handleShare = async () => {
    if (!product) return;
    try {
      await Share.share({
        message: t('product.shareMessage', {
          name: product.name,
          price: formatCurrency(product.price),
          unit: getUnitLabel(t, product.unit),
          farmer: product.farmer_name,
        }),
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleMessageFarmer = () => {
    if (!farmerUserId) return;
    requireAuth(t('product.signInChatMobile'), async () => {
      setMessagingFarmer(true);
      try {
        const conv = await getOrCreateConversation(farmerUserId);
        router.push(`/chat/${conv.id}`);
      } catch {
        setActionError(t('product.chatStartError'));
      } finally {
        setMessagingFarmer(false);
      }
    });
  };

  const handleAddToCart = () => {
    if (!product) return;
    requireAuth(t('product.signInCartMobile'), async () => {
      setActionError(null);
      setAddedBanner(null);
      setAddingToCart(true);
      try {
        await addToCart(product.id, selectedQty, isPrebookable);
        setAddedBanner(
          t('product.addedBasketBanner', {
            qty: selectedQty,
            unit: getUnitLabel(t, product.unit),
            name: product.name,
          })
        );
      } catch {
        setActionError(t('product.addCartErrorMobile'));
      } finally {
        setAddingToCart(false);
      }
    });
  };

  const handleJoinWaitlist = () => {
    if (!product) return;
    requireAuth(t('product.signInWaitlistMobile'), async () => {
      setActionError(null);
      setWaitlistSubmitting(true);
      try {
        await waitlistProduct(product.slug, selectedQty);
        setWaitlistDone(true);
      } catch {
        setActionError(t('product.waitlistErrorMobile'));
      } finally {
        setWaitlistSubmitting(false);
      }
    });
  };

  const handleSubmitReview = async () => {
    if (!product) return;
    if (!reviewComment.trim()) {
      setReviewError(t('product.reviewCommentRequiredMobile'));
      return;
    }
    setReviewError(null);
    setSubmittingReview(true);
    try {
      await createProductReview(product.slug, {
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewComment('');
      setReviewRating(5);
      setShowReviewForm(false);
      await queryClient.invalidateQueries({ queryKey: ['product', id] });
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setReviewError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('product.reviewSubmitErrorMobile')
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('product.detailsTitle')} showBack />
        <LoadingState message={t('product.loadingDetails')} />
      </View>
    );
  }

  if (isError || !product) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('product.detailsTitle')} showBack />
        <ErrorState
          title={t('product.notFoundMobileTitle')}
          description={t('product.notFoundMobileDesc')}
          onRetry={() => refetch()}
          retrying={isRefetching}
        />
      </View>
    );
  }

  const images = product.images ?? [];
  const displayUnit = getUnitLabel(t, product.unit);
  const marketLabel =
    product.market_state === 'AVAILABLE_NOW'
      ? t('marketplace.stateAvailableNow')
      : product.market_state === 'READY_FOR_PREBOOKING'
      ? t('marketplace.statePrebookOpen')
      : product.market_state === 'READY_TO_HARVEST'
      ? t('marketplace.stateHarvestSoon')
      : product.market_state === 'LOW_STOCK'
      ? t('marketplace.stateLowStock')
      : product.market_state === 'SOLD_OUT'
      ? t('marketplace.stateSoldOut')
      : product.market_state || (product.in_stock ? t('marketplace.inStock') : t('marketplace.stateUpcoming'));

  const farmerDisplayName = farmerProfile?.user?.first_name
    ? `${farmerProfile.user.first_name} ${farmerProfile.user.last_name || ''}`.trim()
    : product.farmer_name;
  const farmTitle = farmerProfile?.farm_name || t('product.farmersFarm', { name: farmerDisplayName });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 120 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.brand.primary}
          />
        }
      >
        {/* Multi-Image Media Gallery */}
        <View
          style={[
            styles.galleryBox,
            { backgroundColor: colors.background.elevated },
          ]}
        >
          {images.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                setActiveImageIndex(index);
              }}
            >
              {images.map((img) => (
                <Image
                  key={img.id}
                  source={{ uri: img.image }}
                  style={styles.heroImage}
                  resizeMode="cover"
                />
              ))}
            </ScrollView>
          ) : (
            <View style={[styles.emptyHero, { backgroundColor: colors.brand.soft }]}>
              <Leaf size={64} color={colors.brand.text} />
              <AppText variant="bodySmall" color={colors.brand.text} weight="semibold">
                {product.category_name || t('product.freshFarmProduce')}
              </AppText>
            </View>
          )}

          {/* Top Floating Actions */}
          <View
            style={[
              styles.floatingHeader,
              { top: Math.max(safeTopInset, 12) + 4 },
            ]}
          >
            <TouchableOpacity
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel={t('common.goBack')}
              style={[
                styles.circleBtn,
                shadows.floating,
                { backgroundColor: colors.background.surface },
              ]}
            >
              <ArrowLeft size={20} color={colors.text.primary} />
            </TouchableOpacity>

            <View style={styles.rightCircleRow}>
              {user?.user_type !== 'farmer' ? (
                <TouchableOpacity
                  onPress={handleToggleSave}
                  disabled={savingBookmark}
                  accessibilityRole="button"
                  accessibilityLabel={
                    product.is_saved ? t('product.unsaveProductAria') : t('product.saveProductAria')
                  }
                  style={[
                    styles.circleBtn,
                    shadows.floating,
                    { backgroundColor: colors.background.surface },
                  ]}
                >
                  <Bookmark
                    size={20}
                    color={product.is_saved ? colors.brand.primary : colors.text.primary}
                    fill={product.is_saved ? colors.brand.primary : 'transparent'}
                  />
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                onPress={handleToggleFollow}
                accessibilityRole="button"
                accessibilityLabel={
                  product.is_following ? t('product.unfollowProductAria') : t('product.followProductAria')
                }
                style={[
                  styles.circleBtn,
                  shadows.floating,
                  { backgroundColor: colors.background.surface },
                ]}
              >
                <Heart
                  size={20}
                  color={product.is_following ? colors.status.danger : colors.text.primary}
                  fill={product.is_following ? colors.status.danger : 'transparent'}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleShare}
                accessibilityRole="button"
                accessibilityLabel={t('product.shareProduceAria')}
                style={[
                  styles.circleBtn,
                  shadows.floating,
                  { backgroundColor: colors.background.surface },
                ]}
              >
                <Share2 size={20} color={colors.text.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {images.length > 1 ? (
            <View style={styles.paginationDots}>
              {images.map((img, idx) => (
                <View
                  key={img.id}
                  style={[
                    styles.dot,
                    {
                      width: idx === activeImageIndex ? 20 : 7,
                      backgroundColor:
                        idx === activeImageIndex
                          ? colors.brand.primary
                          : 'rgba(255,255,255,0.65)',
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.contentWrap}>
          {actionError ? (
            <View
              style={[
                styles.banner,
                {
                  backgroundColor: colors.status.dangerMuted,
                  borderColor: colors.status.danger,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AppText variant="bodySmall" color={colors.status.dangerText} weight="medium">
                {actionError}
              </AppText>
            </View>
          ) : null}

          {addedBanner ? (
            <View
              style={[
                styles.bannerRow,
                {
                  backgroundColor: colors.status.successMuted,
                  borderColor: colors.brand.primary,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <CheckCircle2 size={18} color={colors.brand.text} />
              <AppText
                variant="bodySmall"
                color={colors.brand.text}
                weight="semibold"
                style={styles.flexOne}
              >
                {addedBanner}
              </AppText>
              <TouchableOpacity onPress={() => router.push('/cart')}>
                <AppText variant="label" color={colors.brand.text} weight="bold">
                  {t('product.viewBasket')}
                </AppText>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Badges + Title + Price */}
          <View style={styles.badgesRow}>
            {product.category_name ? (
              <AppBadge label={product.category_name} variant="brand" size="xs" />
            ) : null}
            {product.is_organic ? (
              <AppBadge
                label={t('product.organicCertified')}
                variant="organic"
                size="xs"
                icon={<Leaf size={11} color={colors.brand.text} />}
              />
            ) : null}
            <AppBadge
              label={marketLabel}
              variant={product.market_state ? 'marketState' : 'success'}
              marketState={product.market_state}
              size="xs"
            />
          </View>

          <AppText variant="h1" weight="bold">
            {product.name}
          </AppText>

          <View style={styles.priceRatingRow}>
            <View style={styles.priceGroup}>
              <AppText
                variant="h1"
                weight="bold"
                color={colors.brand.text}
                tabularNums
              >
                {formatCurrency(product.price)}
              </AppText>
              <AppText variant="body" color={colors.text.secondary}>
                / {displayUnit}
              </AppText>
            </View>

            <View
              style={[
                styles.ratingPill,
                {
                  backgroundColor: colors.background.container,
                  borderColor: colors.border.subtle,
                  borderRadius: radius.full,
                },
              ]}
            >
              <Star
                size={14}
                color={colors.brand.yellow}
                fill={ratingSummary.rating ? colors.brand.yellow : 'transparent'}
              />
              <AppText variant="label" weight="bold" tabularNums>
                {ratingSummary.rating !== null
                  ? `${ratingSummary.rating} (${ratingSummary.count})`
                  : t('product.newHarvest')}
              </AppText>
            </View>
          </View>

          <View style={styles.stockMetaRow}>
            <AppText variant="caption" color={colors.text.secondary}>
              {isPrebookable
                ? t('product.prebookableYield', { qty: Number(product.available_quantity || 0), unit: displayUnit })
                : t('product.availableStock', { qty: Number(product.stock_quantity || 0), unit: displayUnit })}
            </AppText>
            {minOrder > 1 ? (
              <AppText variant="caption" color={colors.text.muted}>
                • {t('product.minOrderShort', { qty: minOrder, unit: displayUnit })}
              </AppText>
            ) : null}
          </View>

          {(product.harvest_grade ||
            product.shelf_life_days ||
            product.harvest_lot_code ||
            product.storage_tip) ? (
            <View style={{ gap: 6, marginTop: 4 }}>
              <View style={styles.badgesRow}>
                {product.harvest_grade ? (
                  <AppBadge
                    label={
                      product.harvest_grade === 'grade_a'
                        ? t('grades.gradeA')
                        : product.harvest_grade === 'grade_b'
                          ? t('grades.gradeB')
                          : product.harvest_grade === 'heirloom'
                            ? t('grades.heirloom')
                            : product.harvest_grade
                    }
                    variant="neutral"
                    size="xs"
                  />
                ) : null}
                {product.shelf_life_days ? (
                  <AppBadge
                    label={t(
                      product.shelf_life_days === 1 ? 'product.bestWithin_one' : 'product.bestWithin_other',
                      { count: product.shelf_life_days }
                    )}
                    variant="success"
                    size="xs"
                  />
                ) : null}
                {product.harvest_lot_code ? (
                  <AppBadge label={t('product.lotShort', { code: product.harvest_lot_code })} variant="neutral" size="xs" />
                ) : null}
              </View>
              {product.storage_tip ? (
                <AppText variant="caption" color={colors.text.secondary}>
                  {t('product.storageShort', { tip: product.storage_tip })}
                </AppText>
              ) : null}
            </View>
          ) : null}

          {/* Farmer Attribution Card */}
          <AppCard
            variant="elevated"
            padding="md"
            onPress={
              farmerUserId
                ? () => router.push(`/farmer/${farmerUserId}`)
                : undefined
            }
          >
            <View style={styles.farmerRow}>
              <Avatar
                src={farmerProfile?.user?.profile_picture}
                name={farmerDisplayName}
                size={48}
              />

              <View style={styles.farmerInfo}>
                <View style={styles.farmerTitleRow}>
                  <AppText variant="body" weight="bold" numberOfLines={1}>
                    {farmTitle}
                  </AppText>
                  <ShieldCheck size={15} color={colors.brand.primary} />
                </View>

                <View style={styles.locationRow}>
                  <MapPin size={13} color={colors.text.muted} />
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    {farmerProfile?.location || t('product.byFarmer', { name: farmerDisplayName })}
                  </AppText>
                </View>
              </View>

              {!isFarmerOwner && farmerUserId ? (
                <TouchableOpacity
                  onPress={handleMessageFarmer}
                  disabled={messagingFarmer}
                  accessibilityRole="button"
                  accessibilityLabel={t('product.messageFarmer')}
                  style={[
                    styles.chatIconBtn,
                    {
                      backgroundColor: colors.brand.soft,
                      borderColor: colors.border.subtle,
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <MessageCircle size={18} color={colors.brand.text} />
                </TouchableOpacity>
              ) : null}
            </View>
          </AppCard>

          {/* Live Crop Progress & Harvest Card */}
          {product.crop_stage ||
          product.harvest_date ||
          product.harvest_countdown !== undefined ? (
            <AppCard variant="tinted" padding="md" style={styles.cropCard}>
              <View style={styles.cropHeaderRow}>
                <View style={styles.cropTitleLeft}>
                  <Sprout size={18} color={colors.brand.text} />
                  <AppText variant="body" weight="bold">
                    {t('product.liveCropGrowthStatus')}
                  </AppText>
                </View>
                {product.crop_stage ? (
                  <AppBadge
                    label={getCropStageLabel(t, product.crop_stage)}
                    variant="cropStage"
                    stage={product.crop_stage}
                    size="xs"
                  />
                ) : null}
              </View>

              {typeof product.progress_percentage === 'number' ? (
                <View style={styles.progressSection}>
                  <View style={styles.progressLabels}>
                    <AppText variant="caption" color={colors.text.secondary}>
                      {t('product.maturityProgress')}
                    </AppText>
                    <AppText variant="caption" weight="bold" color={colors.brand.text} tabularNums>
                      {Math.round(product.progress_percentage)}%
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.progressTrack,
                      {
                        backgroundColor: colors.background.surface,
                        borderRadius: radius.full,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(100, Math.max(4, product.progress_percentage))}%`,
                          backgroundColor: colors.brand.primary,
                          borderRadius: radius.full,
                        },
                      ]}
                    />
                  </View>
                </View>
              ) : null}

              <View style={styles.cropMetaFooter}>
                {(product.expected_harvest_date || product.harvest_date) ? (
                  <View style={styles.metaChip}>
                    <CalendarClock size={14} color={colors.brand.text} />
                    <AppText variant="caption" color={colors.text.secondary}>
                      {t('product.expectedShort', { date: formatDate(product.expected_harvest_date || product.harvest_date!, locale) })}
                    </AppText>
                  </View>
                ) : null}

                {typeof product.harvest_countdown === 'number' ? (
                  <AppBadge
                    label={
                      product.harvest_countdown > 0
                        ? t('product.daysToHarvest', { days: product.harvest_countdown })
                        : t('product.harvestWindowOpen')
                    }
                    variant="info"
                    size="xs"
                  />
                ) : null}

                {(product.prebook_cutoff_days ?? 0) > 0 && product.prebook_closes_on ? (
                  <AppBadge
                    label={
                      product.is_prebook_cutoff_reached
                        ? t('product.prebookClosedShort', { date: formatDate(product.prebook_closes_on, locale) })
                        : t('product.prebookClosesShort', { date: formatDate(product.prebook_closes_on, locale) })
                    }
                    variant={product.is_prebook_cutoff_reached ? 'warning' : 'neutral'}
                    size="xs"
                  />
                ) : null}
              </View>
            </AppCard>
          ) : null}

          {/* Description */}
          <AppCard variant="default" padding="lg" style={styles.descCard}>
            <AppText variant="h3" weight="bold">
              {t('product.aboutHarvest')}
            </AppText>
            <AppText variant="body" color={colors.text.secondary}>
              {product.description || t('product.defaultDescMobile')}
            </AppText>

            <FarmketTrustBadges isOrganic={product.is_organic} style={styles.trustBadges} />
          </AppCard>

          {/* Local Mandi Reference Comparison (P7-MND-01) */}
          {mandiComparison?.comparable && mandiComparison.primary_benchmark ? (
            <AppCard variant="tinted" padding="md" style={styles.cropCard}>
              <View style={styles.cropHeaderRow}>
                <AppText variant="body" weight="bold">
                  {t('product.vsLocalMandi')}
                </AppText>
                <AppBadge
                  label={
                    mandiComparison.price_position === 'below_mandi'
                      ? t('product.belowMandiShort', { pct: Math.abs(mandiComparison.delta_percent ?? 0) })
                      : mandiComparison.price_position === 'above_mandi'
                        ? t('product.aboveMandiShort', { pct: Math.abs(mandiComparison.delta_percent ?? 0) })
                        : t('product.atMandiShort')
                  }
                  variant={
                    mandiComparison.price_position === 'below_mandi'
                      ? 'success'
                      : mandiComparison.price_position === 'above_mandi'
                        ? 'warning'
                        : 'neutral'
                  }
                  size="xs"
                />
              </View>
              <AppText variant="bodySmall" weight="semibold" tabularNums>
                {t('product.mandiModalLine', { market: mandiComparison.primary_benchmark.market_name })}{' '}
                {formatCurrency(mandiComparison.primary_benchmark.modal_price)} /{' '}
                {getUnitLabel(t, mandiComparison.primary_benchmark.unit)}
              </AppText>
              <AppText variant="caption" color={colors.text.muted}>
                {mandiComparison.source_label} • {formatDate(mandiComparison.reference_date || mandiComparison.primary_benchmark.reference_date, locale)}
              </AppText>
            </AppCard>
          ) : null}

          {/* Reviews & Ratings */}
          <AppCard variant="default" padding="lg" style={styles.reviewsCard}>
            <View style={styles.reviewsHeader}>
              <View>
                <AppText variant="h3" weight="bold">
                  {t('product.reviewsTitleMobile', { count: ratingSummary.count })}
                </AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  {t('product.reviewsSubtitleMobile')}
                </AppText>
              </View>

              {isBuyer ? (
                <SecondaryButton
                  title={showReviewForm ? t('common.close') : t('product.writeReviewShort')}
                  size="sm"
                  onPress={() => setShowReviewForm((prev) => !prev)}
                />
              ) : null}
            </View>

            {showReviewForm && isBuyer ? (
              <View
                style={[
                  styles.reviewForm,
                  {
                    backgroundColor: colors.background.container,
                    borderColor: colors.border.subtle,
                    borderRadius: radius.lg,
                  },
                ]}
              >
                <AppText variant="label" weight="bold">
                  {t('product.yourRating')}
                </AppText>
                <View style={styles.starsInputRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity
                      key={star}
                      onPress={() => setReviewRating(star)}
                      accessibilityRole="button"
                      accessibilityLabel={t('product.rateStarsAria', { count: star })}
                      style={styles.starBtn}
                    >
                      <Star
                        size={26}
                        color={colors.brand.yellow}
                        fill={star <= reviewRating ? colors.brand.yellow : 'transparent'}
                      />
                    </TouchableOpacity>
                  ))}
                </View>

                <AppInput
                  label={t('product.reviewCommentLabel')}
                  placeholder={t('product.reviewPlaceholder')}
                  value={reviewComment}
                  onChangeText={(txt) => {
                    setReviewComment(txt);
                    if (reviewError) setReviewError(null);
                  }}
                  multiline
                  numberOfLines={3}
                  error={reviewError || undefined}
                />

                <PrimaryButton
                  title={t('product.submitReview')}
                  loading={submittingReview}
                  onPress={handleSubmitReview}
                />
              </View>
            ) : null}

            {(product.reviews ?? []).length === 0 ? (
              <AppText variant="bodySmall" color={colors.text.muted}>
                {t('product.noReviewsMobile')}
              </AppText>
            ) : (
              <View style={styles.reviewsList}>
                {product.reviews.map((rev) => (
                  <View
                    key={rev.id}
                    style={[
                      styles.reviewItem,
                      { borderTopColor: colors.border.subtle },
                    ]}
                  >
                    <View style={styles.reviewTop}>
                      <AppText variant="bodySmall" weight="bold">
                        {rev.buyer_name || t('product.verifiedBuyer')}
                      </AppText>
                      <View style={styles.reviewStars}>
                        <Star
                          size={13}
                          color={colors.brand.yellow}
                          fill={colors.brand.yellow}
                        />
                        <AppText variant="caption" weight="bold" tabularNums>
                          {rev.rating}.0
                        </AppText>
                        <AppText variant="caption" color={colors.text.muted}>
                          • {formatDate(rev.created_at, locale)}
                        </AppText>
                      </View>
                    </View>
                    <AppText variant="bodySmall" color={colors.text.secondary}>
                      {rev.comment}
                    </AppText>
                  </View>
                ))}
              </View>
            )}
          </AppCard>
        </View>
      </ScrollView>

      {/* Bottom Sticky Action Bar */}
      <View
        style={[
          styles.bottomBar,
          shadows.floating,
          {
            backgroundColor: colors.background.surface,
            borderTopColor: colors.border.subtle,
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        {isFarmerOwner ? (
          <View style={styles.bottomRow}>
            <SecondaryButton
              title={t('product.manageCrops')}
              size="lg"
              style={styles.flexOne}
              onPress={() => router.push('/farmer/crops')}
            />
            <PrimaryButton
              title={t('product.editListing')}
              size="lg"
              style={styles.flexOne}
              onPress={() => router.push(`/farmer/product-form?slug=${product.slug}`)}
            />
          </View>
        ) : user?.user_type === 'farmer' ? (
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            {t('product.farmerSignedInNote')}
          </AppText>
        ) : !product.in_stock && product.is_prebook_cutoff_reached ? (
          <View style={styles.bottomRow}>
            <View style={styles.flexOne}>
              <AppText variant="bodySmall" weight="bold">
                {t('product.prebookingWindowClosed')}
              </AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                {t('product.prebookingClosedNote')}
              </AppText>
            </View>
            <PrimaryButton
              title={t('product.prebookingClosed')}
              size="lg"
              disabled
              onPress={() => {}}
            />
          </View>
        ) : isSoldOut ? (
          <View style={styles.bottomRow}>
            <View style={styles.flexOne}>
              <AppText variant="bodySmall" weight="bold">
                {t('product.soldOutHeading')}
              </AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                {waitlistDone
                  ? t('product.onWaitlistNote')
                  : t('product.notifyRestockNote')}
              </AppText>
            </View>
            <PrimaryButton
              title={waitlistDone ? t('product.onWaitlistBtn') : t('product.notifyMeBtn')}
              size="lg"
              disabled={waitlistDone}
              loading={waitlistSubmitting}
              leftIcon={<Bell size={18} color={colors.text.onPrimary} />}
              onPress={handleJoinWaitlist}
            />
          </View>
        ) : isPrebookable ? (
          <View style={styles.bottomRow}>
            <FarmketQuantitySelector
              quantity={selectedQty}
              min={minOrder}
              max={maxBuyQty}
              unit={displayUnit}
              onChange={(next) => setQuantity(next)}
            />
            <PrimaryButton
              title={t('product.prebookToBasket')}
              size="lg"
              loading={addingToCart}
              leftIcon={<CalendarClock size={18} color={colors.text.onPrimary} />}
              onPress={handleAddToCart}
              style={styles.actionCta}
            />
          </View>
        ) : (
          <View style={styles.bottomRow}>
            <FarmketQuantitySelector
              quantity={selectedQty}
              min={minOrder}
              max={maxBuyQty}
              unit={displayUnit}
              onChange={(next) => setQuantity(next)}
            />
            <PrimaryButton
              title={t('product.addToBasket')}
              size="lg"
              loading={addingToCart}
              leftIcon={<ShoppingBag size={18} color={colors.text.onPrimary} />}
              onPress={handleAddToCart}
              style={styles.actionCta}
            />
          </View>
        )}
      </View>

      <AuthGateModal
        visible={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        description={authReason}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  galleryBox: {
    width: '100%',
    height: 310,
    position: 'relative',
  },
  heroImage: {
    width: SCREEN_WIDTH,
    height: 310,
  },
  emptyHero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  floatingHeader: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rightCircleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paginationDots: {
    position: 'absolute',
    bottom: 14,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  contentWrap: {
    padding: 16,
    gap: 14,
  },
  banner: {
    padding: 12,
    borderWidth: 1,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
  },
  flexOne: {
    flex: 1,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  priceRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  stockMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  farmerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  farmerInfo: {
    flex: 1,
    gap: 2,
  },
  farmerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chatIconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  cropCard: {
    gap: 10,
  },
  cropHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cropTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressSection: {
    gap: 6,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressTrack: {
    height: 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  cropMetaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  descCard: {
    gap: 10,
  },
  trustBadges: {
    marginTop: 6,
  },
  reviewsCard: {
    gap: 12,
  },
  reviewsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  reviewForm: {
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  starsInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  starBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewsList: {
    gap: 12,
  },
  reviewItem: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewStars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionCta: {
    flex: 1,
  },
});
