import React, { useMemo, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight,
  CalendarClock,
  Info,
  Leaf,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react-native';
import { CartItem } from '../api/orders';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppText,
  ConfirmationDialog,
  EmptyState,
  LoadingState,
  PrimaryButton,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { getUnitLabel } from '../i18n/labels';
import { formatCurrency } from '../utils/format';

type BasketFilter = 'all' | 'ready' | 'prebook';

export default function CartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, shadows } = useTheme();
  const { user } = useAuth();
  const { cart, loading, itemCount, refreshCart, updateQuantity, removeItem } = useCart();
  const { t, plural } = useI18n();

  const [filter, setFilter] = useState<BasketFilter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [confirmRemoveItem, setConfirmRemoveItem] = useState<CartItem | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const items = useMemo(() => cart?.items ?? [], [cart?.items]);

  const readyItems = useMemo(
    () => items.filter((item) => !item.is_prebooking),
    [items]
  );
  const prebookItems = useMemo(
    () => items.filter((item) => Boolean(item.is_prebooking)),
    [items]
  );

  const visibleItems = useMemo(() => {
    if (filter === 'ready') return readyItems;
    if (filter === 'prebook') return prebookItems;
    return items;
  }, [filter, items, readyItems, prebookItems]);

  const readySubtotal = useMemo(
    () => readyItems.reduce((sum, item) => sum + Number(item.subtotal || 0), 0),
    [readyItems]
  );
  const prebookSubtotal = useMemo(
    () => prebookItems.reduce((sum, item) => sum + Number(item.subtotal || 0), 0),
    [prebookItems]
  );

  const isMixedBasket = readyItems.length > 0 && prebookItems.length > 0;
  const totalAmount = Number(cart?.total_price || 0);

  const handleRefresh = async () => {
    setRefreshing(true);
    setActionError(null);
    try {
      await refreshCart();
    } finally {
      setRefreshing(false);
    }
  };

  const handleQuantityChange = async (item: CartItem, nextQty: number) => {
    const minOrder = Math.max(1, item.product_details?.minimum_order || 1);
    const maxAllowed = item.is_prebooking
      ? Number(item.product_details?.available_quantity || 999)
      : Number(item.product_details?.stock_quantity || 999);

    if (nextQty < minOrder) {
      setConfirmRemoveItem(item);
      return;
    }
    if (maxAllowed > 0 && nextQty > maxAllowed) {
      setActionError(
        t('cart.maxAvailableError', {
          name: item.product_details?.name || t('cart.thisItem'),
          max: maxAllowed,
          unit: getUnitLabel(t, item.product_details?.unit || 'unit'),
        })
      );
      return;
    }

    setActionError(null);
    setUpdatingId(item.id);
    try {
      await updateQuantity(item.id, nextQty);
    } catch {
      setActionError(t('cart.updateQtyError'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemoveItem) return;
    setUpdatingId(confirmRemoveItem.id);
    setActionError(null);
    try {
      await removeItem(confirmRemoveItem.id);
      setConfirmRemoveItem(null);
    } catch {
      setActionError(t('cart.removeItemError'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmClearAll = async () => {
    if (items.length === 0) {
      setConfirmClearAll(false);
      return;
    }
    setClearingAll(true);
    setActionError(null);
    try {
      for (const item of items) {
        await removeItem(item.id);
      }
      setConfirmClearAll(false);
    } catch {
      setActionError(t('cart.clearAllError'));
    } finally {
      setClearingAll(false);
    }
  };

  if (!user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('cart.yourBasket')} showBack />
        <EmptyState
          icon={<ShoppingBag size={36} color={colors.brand.text} />}
          title={t('cart.signInTitle')}
          description={t('cart.signInDesc')}
          actionTitle={t('product.signInAction')}
          onAction={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  if (user.user_type !== 'buyer') {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('cart.stepBasket')} showBack />
        <EmptyState
          icon={<Leaf size={36} color={colors.brand.text} />}
          title={t('cart.buyerOnlyTitle')}
          description={t('cart.buyerOnlyDesc')}
          actionTitle={t('cart.goToHome')}
          onAction={() => router.replace('/(tabs)')}
        />
      </View>
    );
  }

  if (loading && !cart) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('cart.yourBasket')} showBack />
        <LoadingState message={t('cart.loadingMobile')} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={t('cart.yourBasket')}
        subtitle={items.length > 0 ? t('cart.unitsAcrossItems', { units: itemCount, items: items.length }) : undefined}
        showBack
        rightActions={
          items.length > 0 ? (
            <TouchableOpacity
              onPress={() => setConfirmClearAll(true)}
              accessibilityRole="button"
              accessibilityLabel={t('cart.clearBasketAria')}
              style={styles.clearBtn}
            >
              <AppText variant="label" color={colors.status.danger} weight="semibold">
                {t('common.clear')}
              </AppText>
            </TouchableOpacity>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag size={38} color={colors.brand.text} />}
          title={t('cart.emptyMobileTitle')}
          description={t('cart.emptyMobileDesc')}
          actionTitle={t('cart.exploreMarketplace')}
          onAction={() => router.push('/(tabs)/search')}
        />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom, 16) + 120 },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.brand.primary}
              />
            }
          >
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

            {isMixedBasket ? (
              <View
                style={[
                  styles.banner,
                  {
                    backgroundColor: colors.status.infoMuted,
                    borderColor: colors.status.info,
                    borderRadius: radius.lg,
                  },
                ]}
              >
                <Info size={18} color={colors.status.infoText} />
                <View style={styles.bannerCopy}>
                  <AppText variant="label" color={colors.status.infoText} weight="bold">
                    {t('cart.mixedTitle')}
                  </AppText>
                  <AppText variant="caption" color={colors.status.infoText}>
                    {t('cart.mixedDesc')}
                  </AppText>
                </View>
              </View>
            ) : null}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {(
                [
                  { id: 'all', label: `${t('common.all')} (${items.length})` },
                  { id: 'ready', label: `${t('cart.filterReady')} (${readyItems.length})` },
                  { id: 'prebook', label: `${t('cart.filterPrebook')} (${prebookItems.length})` },
                ] as { id: BasketFilter; label: string }[]
              ).map((chip) => {
                const active = filter === chip.id;
                return (
                  <TouchableOpacity
                    key={chip.id}
                    onPress={() => setFilter(chip.id)}
                    style={[
                      styles.filterChip,
                      {
                        borderRadius: radius.full,
                        backgroundColor: active
                          ? colors.brand.primary
                          : colors.background.surface,
                        borderColor: active ? colors.brand.primary : colors.border.subtle,
                      },
                    ]}
                  >
                    <AppText
                      variant="label"
                      weight="semibold"
                      color={active ? colors.text.onPrimary : colors.text.secondary}
                    >
                      {chip.label}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.listGap}>
              {visibleItems.map((item) => {
                const prod = item.product_details;
                const primaryImage =
                  prod?.images?.find((img) => img.is_primary)?.image ||
                  prod?.images?.[0]?.image;
                const unitPrice = Number(prod?.price || 0);
                const isBusy = updatingId === item.id;

                return (
                  <AppCard
                    key={item.id}
                    variant="elevated"
                    padding="md"
                    style={styles.itemCard}
                  >
                    <View style={styles.itemTopRow}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() =>
                          router.push(`/product/${prod?.slug || item.product}`)
                        }
                        style={[
                          styles.thumbWrap,
                          {
                            backgroundColor: colors.background.elevated,
                            borderRadius: radius.lg,
                            borderColor: colors.border.subtle,
                          },
                        ]}
                      >
                        {primaryImage ? (
                          <Image
                            source={{ uri: primaryImage }}
                            style={styles.thumbImg}
                            resizeMode="cover"
                          />
                        ) : (
                          <Leaf size={26} color={colors.brand.text} />
                        )}
                      </TouchableOpacity>

                      <View style={styles.itemMeta}>
                        <View style={styles.itemHeaderLine}>
                          <AppText
                            variant="bodyLarge"
                            weight="bold"
                            numberOfLines={1}
                            style={styles.flexOne}
                            onPress={() =>
                              router.push(`/product/${prod?.slug || item.product}`)
                            }
                          >
                            {prod?.name || t('cart.farmProduceDefault')}
                          </AppText>

                          <TouchableOpacity
                            onPress={() => setConfirmRemoveItem(item)}
                            disabled={isBusy}
                            accessibilityRole="button"
                            accessibilityLabel={t('common.removeFromCartAria', { name: prod?.name || t('cart.thisItem') })}
                            style={[
                              styles.trashBtn,
                              { backgroundColor: colors.background.elevated, borderRadius: radius.full },
                            ]}
                          >
                            <Trash2 size={16} color={colors.status.danger} />
                          </TouchableOpacity>
                        </View>

                        <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                          {t('cart.byPrefix')} {prod?.farmer_name || t('cart.verifiedFarmer')}
                        </AppText>

                        <View style={styles.badgeLine}>
                          <AppBadge
                            label={item.is_prebooking ? t('cart.preBookingBadge') : t('cart.filterReady')}
                            variant={item.is_prebooking ? 'warning' : 'success'}
                            size="xs"
                            icon={
                              item.is_prebooking ? (
                                <CalendarClock size={11} color={colors.status.warningText} />
                              ) : undefined
                            }
                          />
                          <AppText variant="caption" color={colors.text.muted} tabularNums>
                            {formatCurrency(unitPrice)} / {getUnitLabel(t, prod?.unit || 'kg')}
                          </AppText>
                        </View>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.itemBottomRow,
                        { borderTopColor: colors.border.subtle },
                      ]}
                    >
                      <View
                        style={[
                          styles.stepper,
                          {
                            backgroundColor: colors.background.container,
                            borderColor: colors.border.subtle,
                            borderRadius: radius.full,
                          },
                        ]}
                      >
                        <TouchableOpacity
                          onPress={() => handleQuantityChange(item, item.quantity - 1)}
                          disabled={isBusy}
                          accessibilityRole="button"
                          accessibilityLabel={t('common.decreaseQtyAria')}
                          style={styles.stepBtn}
                        >
                          <Minus size={16} color={colors.text.primary} />
                        </TouchableOpacity>

                        <AppText
                          variant="bodySmall"
                          weight="bold"
                          tabularNums
                          style={styles.stepValue}
                        >
                          {item.quantity} {prod?.unit ? getUnitLabel(t, prod.unit) : ''}
                        </AppText>

                        <TouchableOpacity
                          onPress={() => handleQuantityChange(item, item.quantity + 1)}
                          disabled={isBusy}
                          accessibilityRole="button"
                          accessibilityLabel={t('common.increaseQtyAria')}
                          style={styles.stepBtn}
                        >
                          <Plus size={16} color={colors.brand.text} />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.subtotalCol}>
                        <AppText variant="caption" color={colors.text.muted}>
                          {t('cart.itemTotal')}
                        </AppText>
                        <AppText
                          variant="h3"
                          weight="bold"
                          color={colors.brand.text}
                          tabularNums
                        >
                          {formatCurrency(item.subtotal)}
                        </AppText>
                      </View>
                    </View>
                  </AppCard>
                );
              })}
            </View>

            <AppCard variant="elevated" padding="lg" style={styles.summaryCard}>
              <AppText variant="h3" weight="bold" style={styles.summaryHeading}>
                {t('cart.farmDirectBreakdown')}
              </AppText>

              {readyItems.length > 0 ? (
                <View style={styles.summaryRow}>
                  <AppText variant="bodySmall" color={colors.text.secondary}>
                    {t('cart.readyHarvestCount', { count: readyItems.length })}
                  </AppText>
                  <AppText variant="bodySmall" weight="semibold" tabularNums>
                    {formatCurrency(readySubtotal)}
                  </AppText>
                </View>
              ) : null}

              {prebookItems.length > 0 ? (
                <View style={styles.summaryRow}>
                  <AppText variant="bodySmall" color={colors.text.secondary}>
                    {t('cart.prebookedCropsCount', { count: prebookItems.length })}
                  </AppText>
                  <AppText variant="bodySmall" weight="semibold" tabularNums>
                    {formatCurrency(prebookSubtotal)}
                  </AppText>
                </View>
              ) : null}

              <View style={styles.summaryRow}>
                <AppText variant="bodySmall" color={colors.text.secondary}>
                  {t('cart.middlemanFee')}
                </AppText>
                <AppText variant="bodySmall" weight="bold" color={colors.brand.text}>
                  {t('cart.zeroDirect')}
                </AppText>
              </View>

              <View
                style={[
                  styles.totalDivider,
                  { borderTopColor: colors.border.subtle },
                ]}
              >
                <AppText variant="bodyLarge" weight="bold">
                  {t('cart.basketTotal')}
                </AppText>
                <AppText variant="h2" weight="bold" color={colors.brand.text} tabularNums>
                  {formatCurrency(totalAmount)}
                </AppText>
              </View>

              <View
                style={[
                  styles.trustNote,
                  {
                    backgroundColor: colors.brand.soft,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <ShieldCheck size={16} color={colors.brand.text} />
                <AppText variant="caption" color={colors.brand.text} style={styles.flexOne}>
                  {t('cart.trustDirectNote')}
                </AppText>
              </View>
            </AppCard>
          </ScrollView>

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
            <View style={styles.bottomRow}>
              <View>
                <AppText variant="caption" color={colors.text.secondary}>
                  {plural('common.itemCount', items.length)}
                </AppText>
                <AppText variant="h2" weight="bold" color={colors.text.primary} tabularNums>
                  {formatCurrency(totalAmount)}
                </AppText>
              </View>

              <PrimaryButton
                title={t('cart.proceedToCheckout')}
                size="lg"
                rightIcon={<ArrowRight size={18} color={colors.text.onPrimary} />}
                onPress={() => router.push('/checkout')}
                style={styles.checkoutBtn}
              />
            </View>
          </View>
        </>
      )}

      <ConfirmationDialog
        visible={Boolean(confirmRemoveItem)}
        title={t('cart.confirmRemoveTitle')}
        description={t('cart.confirmRemoveDesc', { name: confirmRemoveItem?.product_details?.name || t('cart.thisProduce') })}
        confirmLabel={t('common.remove')}
        destructive
        loading={updatingId !== null}
        onConfirm={handleConfirmRemove}
        onCancel={() => setConfirmRemoveItem(null)}
      />

      <ConfirmationDialog
        visible={confirmClearAll}
        title={t('cart.confirmClearTitle')}
        description={t('cart.confirmClearDesc', { count: items.length })}
        confirmLabel={t('cart.clearBasketBtn')}
        destructive
        loading={clearingAll}
        onConfirm={handleConfirmClearAll}
        onCancel={() => setConfirmClearAll(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  clearBtn: {
    minWidth: 48,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 14,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderWidth: 1,
  },
  bannerCopy: {
    flex: 1,
    gap: 2,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
  },
  listGap: {
    gap: 12,
  },
  itemCard: {
    gap: 12,
  },
  itemTopRow: {
    flexDirection: 'row',
    gap: 12,
  },
  thumbWrap: {
    width: 78,
    height: 78,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemMeta: {
    flex: 1,
    gap: 4,
  },
  itemHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  flexOne: {
    flex: 1,
  },
  trashBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    height: 40,
  },
  stepBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    paddingHorizontal: 8,
    minWidth: 54,
    textAlign: 'center',
  },
  subtotalCol: {
    alignItems: 'flex-end',
  },
  summaryCard: {
    gap: 10,
  },
  summaryHeading: {
    marginBottom: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 1,
  },
  trustNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    marginTop: 4,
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
    gap: 14,
  },
  checkoutBtn: {
    flex: 1,
  },
});
