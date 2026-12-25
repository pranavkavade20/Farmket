import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import {
  Banknote,
  Calendar,
  CheckCircle2,
  CreditCard,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  StickyNote,
} from 'lucide-react-native';
import { fetchBuyerProfileApi } from '../api/auth';
import {
  fetchAvailableDeliverySlots,
  formatSlotWindow,
  type DeliverySlot,
} from '../api/deliverySlots';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  EmptyState,
  LoadingState,
  PrimaryButton,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { getUnitLabel } from '../i18n/labels';
import { formatCurrency, formatDate } from '../utils/format';

type PaymentOptionId = 'cod' | 'upi' | 'online';

const PAYMENT_OPTIONS: {
  id: PaymentOptionId;
  labelKey: string;
  subtitleKey: string;
  badgeKey?: string;
}[] = [
  {
    id: 'cod',
    labelKey: 'payments.methodCod',
    subtitleKey: 'checkout.codSubtitleMobile',
    badgeKey: 'payments.popularBadge',
  },
  {
    id: 'upi',
    labelKey: 'payments.methodUpi',
    subtitleKey: 'checkout.upiSubtitleMobile',
  },
  {
    id: 'online',
    labelKey: 'payments.methodOnline',
    subtitleKey: 'checkout.onlineSubtitleMobile',
  },
];

export default function CheckoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, radius, shadows } = useTheme();
  const { user } = useAuth();
  const { cart, checkout } = useCart();
  const { t, plural, locale } = useI18n();

  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || '');
  const [addressPrefilled, setAddressPrefilled] = useState(false);
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentOptionId>('cod');
  const [slots, setSlots] = useState<DeliverySlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completingOrderId, setCompletingOrderId] = useState<number | null>(null);

  const items = cart?.items ?? [];
  const totalAmount = Number(cart?.total_price || 0);
  const hasPrebookingItems = items.some((i) => Boolean(i.is_prebooking));

  useEffect(() => {
    let active = true;
    fetchAvailableDeliverySlots()
      .then((res) => {
        if (active) {
          setSlots(res.results || []);
          setSlotsError(false);
        }
      })
      .catch(() => {
        if (active) {
          setSlotsError(true);
          setSlots([]);
        }
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadSavedAddress = async () => {
      if (!user || user.user_type !== 'buyer') return;
      try {
        const profile = await fetchBuyerProfileApi();
        const saved = profile?.delivery_address?.trim() || user.address?.trim() || '';
        if (active && saved && !deliveryAddress) {
          setDeliveryAddress(saved);
          setAddressPrefilled(true);
        }
      } catch {
        if (active && user.address?.trim() && !deliveryAddress) {
          setDeliveryAddress(user.address.trim());
          setAddressPrefilled(true);
        }
      }
    };
    loadSavedAddress();
    return () => {
      active = false;
    };
    // Run only once for buyer profile prefill
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handlePlaceOrder = async () => {
    const trimmedAddress = deliveryAddress.trim();
    if (!trimmedAddress) {
      setAddressError(t('checkout.addressRequiredMobile'));
      return;
    }
    if (trimmedAddress.length < 10) {
      setAddressError(t('checkout.addressShortMobile'));
      return;
    }

    setAddressError(null);
    setSubmitError(null);
    setSubmitting(true);
    try {
      const createdOrder = await checkout({
        delivery_address: trimmedAddress,
        payment_method: paymentMethod,
        notes: notes.trim() || undefined,
        ...(selectedSlotId ? { delivery_slot_id: selectedSlotId } : {}),
      });
      setCompletingOrderId(createdOrder.id);
      if (createdOrder.payment_session?.hosted_checkout_url) {
        const redirectUrl = Linking.createURL(`order/${createdOrder.id}`);
        const sep = createdOrder.payment_session.hosted_checkout_url.includes('?') ? '&' : '?';
        const targetUrl = `${createdOrder.payment_session.hosted_checkout_url}${sep}redirect_uri=${encodeURIComponent(redirectUrl)}`;
        try {
          await WebBrowser.openAuthSessionAsync(targetUrl, redirectUrl);
        } catch {
          // Buyer can retry from Order Details screen if browser session is closed early
        }
      }
      router.replace(`/order/${createdOrder.id}`);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setSubmitError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('checkout.orderPlaceErrorMobile')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (completingOrderId !== null) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('cart.stepCheckout')} showBack={false} />
        <LoadingState message={t('checkout.completingCheckout')} />
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('cart.stepCheckout')} showBack />
        <EmptyState
          icon={<ShoppingBag size={36} color={colors.brand.text} />}
          title={t('checkout.noItemsTitle')}
          description={t('checkout.noItemsDesc')}
          actionTitle={t('checkout.browseMarketplace')}
          onAction={() => router.replace('/(tabs)/search')}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader
        title={t('cart.stepCheckout')}
        subtitle={`${plural('common.itemCount', items.length)} • ${formatCurrency(totalAmount)}`}
        showBack
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 120 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {submitError ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.status.dangerMuted,
                borderColor: colors.status.danger,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppText variant="bodySmall" color={colors.status.dangerText} weight="medium">
              {submitError}
            </AppText>
          </View>
        ) : null}

        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <MapPin size={18} color={colors.brand.text} />
            <AppText variant="h3" weight="bold" style={styles.flexOne}>
              {t('checkout.deliveryLocation')}
            </AppText>
            {addressPrefilled ? (
              <AppBadge label={t('checkout.savedAddressBadge')} variant="brand" size="xs" />
            ) : null}
          </View>

          <AppInput
            label={t('checkout.fullAddressLabel')}
            placeholder={t('checkout.addressPlaceholderMobile')}
            value={deliveryAddress}
            onChangeText={(text) => {
              setDeliveryAddress(text);
              if (addressError) setAddressError(null);
            }}
            multiline
            numberOfLines={3}
            error={addressError || undefined}
            style={styles.multilineInput}
          />

          <AppInput
            label={t('checkout.notesLabelMobile')}
            placeholder={t('checkout.notesPlaceholderMobile')}
            value={notes}
            onChangeText={setNotes}
            leftIcon={<StickyNote size={18} color={colors.text.muted} />}
          />
        </AppCard>

        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <CreditCard size={18} color={colors.brand.text} />
            <AppText variant="h3" weight="bold">
              {t('checkout.paymentMethod')}
            </AppText>
          </View>

          <View style={styles.paymentList}>
            {PAYMENT_OPTIONS.map((option) => {
              const selected = paymentMethod === option.id;
              return (
                <TouchableOpacity
                  key={option.id}
                  onPress={() => setPaymentMethod(option.id)}
                  activeOpacity={0.85}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={[
                    styles.paymentCard,
                    {
                      borderRadius: radius.lg,
                      backgroundColor: selected
                        ? colors.brand.soft
                        : colors.background.container,
                      borderColor: selected
                        ? colors.brand.primary
                        : colors.border.subtle,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.paymentIconBox,
                      {
                        backgroundColor: selected
                          ? colors.brand.primary
                          : colors.background.surface,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    {option.id === 'cod' ? (
                      <Banknote
                        size={20}
                        color={selected ? colors.text.onPrimary : colors.brand.text}
                      />
                    ) : option.id === 'upi' ? (
                      <Smartphone
                        size={20}
                        color={selected ? colors.text.onPrimary : colors.brand.text}
                      />
                    ) : (
                      <CreditCard
                        size={20}
                        color={selected ? colors.text.onPrimary : colors.brand.text}
                      />
                    )}
                  </View>

                  <View style={styles.paymentInfo}>
                    <View style={styles.paymentHeader}>
                      <AppText variant="body" weight="bold">
                        {t(option.labelKey)}
                      </AppText>
                      {option.badgeKey ? (
                        <AppBadge label={t(option.badgeKey)} variant="success" size="xs" />
                      ) : null}
                    </View>
                    <AppText variant="caption" color={colors.text.secondary}>
                      {t(option.subtitleKey)}
                    </AppText>
                  </View>

                  <View
                    style={[
                      styles.radioCircle,
                      {
                        borderColor: selected ? colors.brand.primary : colors.border.strong,
                        backgroundColor: selected ? colors.brand.primary : 'transparent',
                      },
                    ]}
                  >
                    {selected ? <View style={[styles.radioDot, { backgroundColor: colors.text.onPrimary }]} /> : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </AppCard>

        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <Calendar size={18} color={colors.brand.text} />
            <AppText variant="h3" weight="bold" style={styles.flexOne}>
              {t('deliverySlots.title')}
            </AppText>
          </View>
          <AppText variant="caption" color={colors.text.secondary}>
            {t('deliverySlots.subtitle')}
          </AppText>
          {hasPrebookingItems ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.status.warningMuted,
                  borderColor: colors.status.warningText,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AppText variant="caption" color={colors.status.warningText}>
                {t('deliverySlots.prebookingNote')}
              </AppText>
            </View>
          ) : null}
          {slotsLoading ? (
            <AppText variant="caption" color={colors.text.muted}>
              {t('deliverySlots.loading')}
            </AppText>
          ) : slotsError ? (
            <AppText variant="caption" color={colors.status.warningText}>
              {t('deliverySlots.loadError')}
            </AppText>
          ) : slots.length === 0 ? (
            <AppText variant="caption" color={colors.text.muted}>
              {t('deliverySlots.empty')}
            </AppText>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
              {slots.slice(0, 12).map((slot) => {
                const selected = selectedSlotId === slot.id;
                const disabled = !slot.is_available;
                const winLabel =
                  slot.window_code === 'custom' && slot.label
                    ? slot.label
                    : t(`deliverySlots.windows.${slot.window_code}`, slot.label || slot.window_code);
                return (
                  <TouchableOpacity
                    key={slot.id}
                    disabled={disabled}
                    onPress={() => setSelectedSlotId(selected ? null : slot.id)}
                    style={{
                      padding: 10,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: selected ? colors.brand.primary : colors.border.subtle,
                      backgroundColor: selected ? colors.brand.soft : colors.background.surface,
                      opacity: disabled ? 0.5 : 1,
                      minWidth: 140,
                    }}
                  >
                    <AppText variant="caption" weight="bold" numberOfLines={1}>
                      {formatDate(`${slot.slot_date}T12:00:00+05:30`, locale)}
                    </AppText>
                    <AppText variant="bodySmall" weight="semibold" numberOfLines={1}>
                      {winLabel}
                    </AppText>
                    <AppText variant="caption" color={colors.text.secondary} tabularNums>
                      {formatSlotWindow(slot.start_time, slot.end_time)} {t('deliverySlots.istLabel')}
                    </AppText>
                    <AppText variant="caption" color={disabled ? colors.status.dangerText : colors.brand.text}>
                      {disabled ? t('deliverySlots.full') : t('deliverySlots.remaining', { count: slot.remaining_capacity })}
                    </AppText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </AppCard>

        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <AppText variant="h3" weight="bold">
            {t('checkout.orderSummaryCount', { count: items.length })}
          </AppText>

          <View style={styles.itemsPreview}>
            {items.map((item) => (
              <View key={item.id} style={styles.previewRow}>
                <View style={styles.flexOne}>
                  <AppText variant="bodySmall" weight="semibold" numberOfLines={1}>
                    {item.quantity} {item.product_details?.unit ? getUnitLabel(t, item.product_details.unit) : ''} ×{' '}
                    {item.product_details?.name || t('cart.farmProduceDefault')}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    {item.product_details?.farmer_name || t('cart.verifiedFarmer')}
                    {item.is_prebooking ? ` • ${t('cart.preBookingBadge')}` : ''}
                  </AppText>
                </View>
                <AppText variant="bodySmall" weight="bold" tabularNums>
                  {formatCurrency(item.subtotal)}
                </AppText>
              </View>
            ))}
          </View>

          <View
            style={[
              styles.totalLine,
              { borderTopColor: colors.border.subtle },
            ]}
          >
            <AppText variant="bodyLarge" weight="bold">
              {t('checkout.payableTotal')}
            </AppText>
            <AppText variant="h2" weight="bold" color={colors.brand.text} tabularNums>
              {formatCurrency(totalAmount)}
            </AppText>
          </View>

          <View
            style={[
              styles.safePill,
              { backgroundColor: colors.brand.soft, borderRadius: radius.md },
            ]}
          >
            <ShieldCheck size={16} color={colors.brand.text} />
            <AppText variant="caption" color={colors.brand.text} style={styles.flexOne}>
              {t('checkout.verifiedDirectNote')}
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
              {t('checkout.payableAmount')}
            </AppText>
            <AppText variant="h2" weight="bold" color={colors.brand.text} tabularNums>
              {formatCurrency(totalAmount)}
            </AppText>
          </View>

          <PrimaryButton
            title={submitting ? t('checkout.placingOrder') : t('cart.placeOrder')}
            size="lg"
            loading={submitting}
            rightIcon={<CheckCircle2 size={18} color={colors.text.onPrimary} />}
            onPress={handlePlaceOrder}
            style={styles.submitBtn}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 14,
  },
  errorBanner: {
    padding: 12,
    borderWidth: 1,
  },
  sectionCard: {
    gap: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flexOne: {
    flex: 1,
  },
  multilineInput: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  paymentList: {
    gap: 10,
  },
  paymentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1.5,
    minHeight: 62,
  },
  paymentIconBox: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentInfo: {
    flex: 1,
    gap: 2,
  },
  paymentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  itemsPreview: {
    gap: 10,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  totalLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  safePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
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
  submitBtn: {
    flex: 1,
  },
});
