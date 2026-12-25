import React, { useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import {
  AlertTriangle,
  Banknote,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Leaf,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  StickyNote,
  Truck,
  XCircle,
} from 'lucide-react-native';
import { getOrCreateConversation } from '../../api/chat';
import { formatSlotWindow, isSafeTrackingUrl } from '../../api/deliverySlots';
import {
  cancelOrder,
  confirmCodPayment,
  fetchOrderDetail,
  getInvoiceDownloadLink,
  getPaymentStatusMeta,
  isFarmerAcceptBlocked,
  OrderItem,
  reorderOrder,
  type ReorderResult,
  retryOrderPayment,
  type ShipmentUpdatePayload,
  updateOrderItemShipment,
  updateOrderItemStatus,
} from '../../api/orders';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  Avatar,
  BottomSheet,
  ConfirmationDialog,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  getOrderStatusLabel,
  getPaymentStatusLabel,
  getRefundStatusLabel,
  getUnitLabel,
} from '../../i18n/labels';
import { formatCurrency, formatDate, formatTime } from '../../utils/format';

const TRACK_STEPS = ['pending', 'processing', 'shipped', 'delivered'] as const;

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const { t, locale } = useI18n();

  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [confirmCancelOrder, setConfirmCancelOrder] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [reorderResult, setReorderResult] = useState<ReorderResult | null>(null);
  const [confirmItemAction, setConfirmItemAction] = useState<{
    item: OrderItem;
    nextStatus: 'processing' | 'shipped' | 'delivered' | 'cancelled';
    title: string;
    description: string;
    destructive?: boolean;
  } | null>(null);
  const [messaging, setMessaging] = useState(false);
  const [paying, setPaying] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [confirmingCod, setConfirmingCod] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [dispatchSheet, setDispatchSheet] = useState<{
    mode: 'ship' | 'update';
    item: OrderItem;
  } | null>(null);
  const [courierInput, setCourierInput] = useState('');
  const [trackingNoInput, setTrackingNoInput] = useState('');
  const [trackingUrlInput, setTrackingUrlInput] = useState('');
  const [shipmentNotesInput, setShipmentNotesInput] = useState('');
  const [shipmentUrlError, setShipmentUrlError] = useState<string | null>(null);
  const [savingShipment, setSavingShipment] = useState(false);

  const openDispatchSheet = (mode: 'ship' | 'update', item: OrderItem) => {
    setCourierInput(item.courier_name || '');
    setTrackingNoInput(item.tracking_number || '');
    setTrackingUrlInput(item.tracking_url || '');
    setShipmentNotesInput(item.shipment_notes || '');
    setShipmentUrlError(null);
    setDispatchSheet({ mode, item });
  };

  const submitDispatchSheet = async () => {
    if (!dispatchSheet) return;
    const cleanedUrl = trackingUrlInput.trim();
    if (cleanedUrl && !isSafeTrackingUrl(cleanedUrl)) {
      setShipmentUrlError(t('shipment.invalidUrlError'));
      return;
    }
    setShipmentUrlError(null);
    setSavingShipment(true);
    setActionError(null);
    try {
      const payload: ShipmentUpdatePayload = {
        courier_name: courierInput.trim(),
        tracking_number: trackingNoInput.trim(),
        tracking_url: cleanedUrl,
        shipment_notes: shipmentNotesInput.trim(),
      };
      if (dispatchSheet.mode === 'ship') {
        await updateOrderItemStatus(dispatchSheet.item.id, 'shipped', payload);
        setActionNotice(
          t('orders.itemUpdatedMobileToast', {
            status: getOrderStatusLabel(t, 'shipped'),
          })
        );
      } else {
        await updateOrderItemShipment(dispatchSheet.item.id, payload);
        setActionNotice(t('shipment.savedToast'));
      }
      await refreshOrderState();
      setDispatchSheet(null);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setActionError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('shipment.saveError')
      );
    } finally {
      setSavingShipment(false);
    }
  };

  const isFarmer = user?.user_type === 'farmer';

  const {
    data: order,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['order', id],
    queryFn: () => fetchOrderDetail(Number(id)),
    enabled: Boolean(id),
  });

  const refreshOrderState = async () => {
    await queryClient.invalidateQueries({ queryKey: ['order', id] });
    await queryClient.invalidateQueries({ queryKey: ['orders'] });
  };

  const handleTransitionItem = async (
    itemId: number,
    nextStatus: 'processing' | 'shipped' | 'delivered' | 'cancelled'
  ) => {
    setActionError(null);
    setActionNotice(null);
    setBusyItemId(itemId);
    try {
      await updateOrderItemStatus(itemId, nextStatus);
      await refreshOrderState();
      setConfirmItemAction(null);
      setActionNotice(
        t('orders.itemUpdatedMobileToast', {
          status: getOrderStatusLabel(t, nextStatus),
        })
      );
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setActionError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('orders.itemUpdateMobileError', 'Unable to update item status right now.')
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    setActionError(null);
    setCancellingOrder(true);
    try {
      await cancelOrder(order.id);
      await refreshOrderState();
      setConfirmCancelOrder(false);
      setActionNotice(t('orders.cancelledSuccess', 'Order cancelled successfully.'));
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setActionError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('orders.cancelMobileError', 'Unable to cancel this order.')
      );
    } finally {
      setCancellingOrder(false);
    }
  };

  const handleMessageUser = async (participantId?: number | null) => {
    if (!participantId) return;
    setMessaging(true);
    setActionError(null);
    try {
      const conv = await getOrCreateConversation(participantId);
      router.push(`/chat/${conv.id}`);
    } catch {
      setActionError(t('orders.chatOpenError', 'Unable to open chat conversation.'));
    } finally {
      setMessaging(false);
    }
  };

  const handlePayNow = async () => {
    if (!order) return;
    setPaying(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const updated = await retryOrderPayment(order.id);
      if (updated.payment_session?.hosted_checkout_url) {
        const redirectUrl = Linking.createURL(`order/${order.id}`);
        const sep = updated.payment_session.hosted_checkout_url.includes('?') ? '&' : '?';
        const targetUrl = `${updated.payment_session.hosted_checkout_url}${sep}redirect_uri=${encodeURIComponent(redirectUrl)}`;
        await WebBrowser.openAuthSessionAsync(targetUrl, redirectUrl);
      }
      await refreshOrderState();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setActionError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('payments.retryPaymentMobileError', 'Unable to start payment session.')
      );
    } finally {
      setPaying(false);
    }
  };

  const handleReorder = async () => {
    if (!order || reordering) return;
    setReordering(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const result = await reorderOrder(order.id);
      setReorderResult(result);
      if (result.added_count > 0) {
        await refreshCart();
        setActionNotice(result.message);
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setActionError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('orders.reorderMobileError', 'Unable to reorder items right now.')
      );
    } finally {
      setReordering(false);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!order) return;
    setDownloadingInvoice(true);
    setActionError(null);
    try {
      const res = await getInvoiceDownloadLink(order.id);
      await WebBrowser.openBrowserAsync(res.download_url);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setActionError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('payments.invoiceDownloadMobileError', 'Unable to download invoice right now.')
      );
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const handleConfirmCod = async (itemIds?: number[]) => {
    if (!order) return;
    setConfirmingCod(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const updated = await confirmCodPayment(order.id, itemIds);
      await refreshOrderState();
      setActionNotice(
        updated.payment_status === 'paid'
          ? t(
              'payments.codConfirmedPaidToast',
              'Cash collection confirmed. Final invoice issued.'
            )
          : t(
              'payments.codConfirmedPartialMobileToast',
              'Cash collection confirmed for your delivered items.'
            )
      );
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } };
      setActionError(
        apiErr?.response?.data?.detail ||
          apiErr?.response?.data?.error ||
          t('payments.codConfirmMobileError', 'Unable to confirm COD collection right now.')
      );
    } finally {
      setConfirmingCod(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('orders.detailHeader', 'Order Details')} showBack />
        <LoadingState message={t('orders.loadingDetailMobile', 'Loading order details...')} />
      </View>
    );
  }

  if (isError || !order) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title={t('orders.detailHeader', 'Order Details')} showBack />
        <ErrorState
          title={t('orders.notFoundMobileTitle', 'Order not found')}
          description={t(
            'orders.notFoundMobileDesc',
            'We could not retrieve details for this order.'
          )}
          onRetry={() => refetch()}
          retrying={isRefetching}
        />
      </View>
    );
  }

  const orderStatus = (order.status || 'pending').toLowerCase();
  const activeStepIdx = TRACK_STEPS.indexOf(
    orderStatus as (typeof TRACK_STEPS)[number]
  );
  const items = order.items ?? [];
  const totalAmount = order.total_amount ?? order.total_price ?? 0;
  const deliveryAddr =
    order.delivery_address ||
    order.shipping_address ||
    t('orders.addressNotProvided', 'Address not provided');
  const buyerName =
    order.buyer_details?.full_name ||
    order.buyer_details?.username ||
    t('orders.farmketBuyerFallback', 'Farmket Buyer');
  const statusHistory = items[0]?.status_history ?? [];
  const paymentMeta = getPaymentStatusMeta(order.payment_status, order.payment_method, t);
  const paymentMethodNormalized = (order.payment_method || 'cod').toLowerCase();
  const paymentStatusNormalized = (order.payment_status || 'unpaid').toLowerCase();
  const canPayOnline =
    !isFarmer &&
    (paymentMethodNormalized === 'online' || paymentMethodNormalized === 'upi') &&
    ['pending_payment', 'failed', 'unpaid'].includes(paymentStatusNormalized) &&
    orderStatus !== 'cancelled' &&
    orderStatus !== 'delivered';
  const canDownloadInvoice =
    !isFarmer && ['paid', 'partially_refunded', 'refunded'].includes(paymentStatusNormalized);
  const farmerAcceptBlocked = isFarmer && isFarmerAcceptBlocked(order);
  const refundedAmount = Number(order.refunded_amount || 0);
  const transactions = order.transactions ?? [];
  const refunds = order.refunds ?? [];
  const hasFailedRefund = refunds.some((r) => r.status === 'failed');
  const uncollectedDeliveredItems = items.filter(
    (it) => it.status === 'delivered' && !it.cod_collected
  );
  const canConfirmCod =
    isFarmer &&
    paymentMethodNormalized === 'cod' &&
    paymentStatusNormalized === 'cod_pending' &&
    uncollectedDeliveredItems.length > 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title={order.order_number || t('orders.orderNumberFallback', { id: order.id })}
        subtitle={t('orders.placedDateShort', { date: formatDate(order.created_at, locale) })}
        showBack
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
            onRefresh={refetch}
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

        {actionNotice ? (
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
              {actionNotice}
            </AppText>
          </View>
        ) : null}

        {/* Status & Stepper Card */}
        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <View style={styles.topStatusRow}>
            <View>
              <AppText variant="caption" color={colors.text.muted}>
                {t('orders.orderStatusLabel', 'Order Status')}
              </AppText>
              <AppText variant="h2" weight="bold" color={colors.brand.text} tabularNums>
                {formatCurrency(totalAmount)}
              </AppText>
            </View>
            <AppBadge
              label={getOrderStatusLabel(t, orderStatus)}
              variant="orderStatus"
              status={orderStatus}
            />
          </View>

          {orderStatus !== 'cancelled' ? (
            <View style={styles.stepperRow}>
              {TRACK_STEPS.map((step, idx) => {
                const done = activeStepIdx >= idx;
                return (
                  <View key={step} style={styles.stepCol}>
                    <View style={styles.stepTrackRow}>
                      <View
                        style={[
                          styles.stepDot,
                          {
                            backgroundColor: done
                              ? colors.brand.primary
                              : colors.background.containerHigh,
                            borderColor: done
                              ? colors.brand.primary
                              : colors.border.strong,
                          },
                        ]}
                      >
                        {done ? (
                          <CheckCircle2 size={12} color={colors.text.onPrimary} />
                        ) : null}
                      </View>
                      {idx < TRACK_STEPS.length - 1 ? (
                        <View
                          style={[
                            styles.stepLine,
                            {
                              backgroundColor:
                                activeStepIdx > idx
                                  ? colors.brand.primary
                                  : colors.border.subtle,
                            },
                          ]}
                        />
                      ) : null}
                    </View>
                    <AppText
                      variant="caption"
                      weight={done ? 'bold' : 'normal'}
                      color={done ? colors.text.primary : colors.text.muted}
                      numberOfLines={2}
                    >
                      {getOrderStatusLabel(t, step)}
                    </AppText>
                  </View>
                );
              })}
            </View>
          ) : (
            <View
              style={[
                styles.cancelledPill,
                {
                  backgroundColor: colors.status.dangerMuted,
                  borderRadius: radius.md,
                },
              ]}
            >
              <XCircle size={16} color={colors.status.dangerText} />
              <AppText variant="bodySmall" color={colors.status.dangerText} weight="semibold">
                {t('orders.cancelledMobilePill', 'This order was cancelled.')}
              </AppText>
            </View>
          )}
        </AppCard>

        {/* Farmer -> Buyer Contact Card */}
        {isFarmer && order.buyer_details ? (
          <AppCard variant="elevated" padding="md" style={styles.buyerCard}>
            <View style={styles.buyerRow}>
              <Avatar
                src={order.buyer_details.profile_picture}
                name={buyerName}
                size={46}
              />
              <View style={styles.flexOne}>
                <AppText variant="label" color={colors.text.muted}>
                  {t('orders.customerLabel', 'Customer')}
                </AppText>
                <AppText variant="body" weight="bold">
                  {buyerName}
                </AppText>
                {order.buyer_details.phone_number ? (
                  <AppText variant="caption" color={colors.text.secondary}>
                    {order.buyer_details.phone_number}
                  </AppText>
                ) : null}
              </View>
              <SecondaryButton
                title={t('orders.messageBtn', 'Message')}
                size="sm"
                loading={messaging}
                leftIcon={<MessageCircle size={15} color={colors.brand.text} />}
                onPress={() => handleMessageUser(order.buyer_details?.id)}
              />
            </View>
          </AppCard>
        ) : null}

        {/* Delivery & Payment Info */}
        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <AppText variant="h3" weight="bold">
            {t('orders.deliveryPaymentSection', 'Delivery & Payment')}
          </AppText>

          <View style={styles.infoLine}>
            <MapPin size={17} color={colors.brand.text} />
            <View style={styles.flexOne}>
              <AppText variant="caption" color={colors.text.muted}>
                {t('orders.deliveryAddressLabel', 'Delivery Address')}
              </AppText>
              <AppText variant="bodySmall" weight="medium">
                {deliveryAddr}
              </AppText>
            </View>
          </View>

          <View style={styles.infoLine}>
            <CreditCard size={17} color={colors.brand.text} />
            <View style={styles.flexOne}>
              <AppText variant="caption" color={colors.text.muted}>
                {t('payments.methodAndStatusLabel', 'Payment Method & Status')}
              </AppText>
              <View style={styles.paymentRow}>
                <AppText variant="bodySmall" weight="medium">
                  {(order.payment_method || 'cod').toUpperCase()}
                </AppText>
                <AppBadge label={paymentMeta.label} variant={paymentMeta.badgeVariant} size="xs" />
              </View>
              <AppText variant="caption" color={colors.text.secondary} style={styles.paymentDesc}>
                {paymentMeta.description}
              </AppText>
            </View>
          </View>

          {!isFarmer && order.invoice_number ? (
            <View style={styles.infoLine}>
              <FileText size={17} color={colors.brand.text} />
              <View style={styles.flexOne}>
                <AppText variant="caption" color={colors.text.muted}>
                  {t('payments.invoiceNumberLabel', 'Invoice Number')}
                </AppText>
                <AppText variant="bodySmall" weight="semibold">
                  {order.invoice_number}
                </AppText>
              </View>
            </View>
          ) : null}

          {!isFarmer && refundedAmount > 0 ? (
            <View style={styles.infoLine}>
              <RefreshCw size={17} color={colors.brand.text} />
              <View style={styles.flexOne}>
                <AppText variant="caption" color={colors.text.muted}>
                  {t('refunds.refundedAmountLabel', 'Refunded Amount')}
                </AppText>
                <AppText variant="bodySmall" weight="semibold" color={colors.brand.text}>
                  {formatCurrency(refundedAmount)}
                </AppText>
              </View>
            </View>
          ) : null}

          {order.delivery_slot_summary ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                padding: 10,
                borderRadius: radius.md,
                backgroundColor: colors.background.container,
              }}
            >
              <Calendar size={17} color={colors.brand.text} />
              <View style={styles.flexOne}>
                <AppText variant="caption" color={colors.text.muted}>
                  {t('deliverySlots.summaryLabel')}
                </AppText>
                <AppText variant="bodySmall" weight="semibold" tabularNums>
                  {formatDate(`${order.delivery_slot_summary.slot_date}T12:00:00+05:30`, locale)} ·{' '}
                  {order.delivery_slot_summary.window_code === 'custom' && order.delivery_slot_summary.label
                    ? order.delivery_slot_summary.label
                    : t(`deliverySlots.windows.${order.delivery_slot_summary.window_code}`, order.delivery_slot_summary.label || order.delivery_slot_summary.window_code)}{' '}
                  ({formatSlotWindow(order.delivery_slot_summary.start_time, order.delivery_slot_summary.end_time)} {t('deliverySlots.istLabel')})
                </AppText>
              </View>
              {order.delivery_slot_summary.released ? (
                <AppBadge label={t('deliverySlots.releasedBadge')} variant="neutral" size="xs" />
              ) : null}
            </View>
          ) : null}

          {isFarmer && farmerAcceptBlocked ? (
            <View
              style={[
                styles.cancelledPill,
                { backgroundColor: colors.status.warningMuted, borderRadius: radius.md },
              ]}
            >
              <AlertTriangle size={16} color={colors.status.warningText} />
              <AppText variant="caption" color={colors.status.warningText} weight="semibold" style={styles.flexOne}>
                {t(
                  'payments.farmerAcceptBlockedMobileAlert',
                  'Buyer digital payment is awaiting verification. Accept & Ship unlock once Paid.'
                )}
              </AppText>
            </View>
          ) : null}

          {canPayOnline ? (
            <PrimaryButton
              title={
                paymentStatusNormalized === 'failed'
                  ? t('payments.retryPaymentBtn', 'Retry Payment')
                  : t('payments.completePaymentBtn', 'Complete Payment')
              }
              size="md"
              loading={paying}
              leftIcon={<CreditCard size={16} color={colors.text.onPrimary} />}
              onPress={handlePayNow}
              fullWidth
            />
          ) : null}

          {!isFarmer && hasFailedRefund ? (
            <View
              style={[
                styles.cancelledPill,
                { backgroundColor: colors.status.dangerMuted, borderRadius: radius.md },
              ]}
            >
              <AlertTriangle size={16} color={colors.status.dangerText} />
              <AppText variant="caption" color={colors.status.dangerText} weight="semibold" style={styles.flexOne}>
                {t(
                  'refunds.failedAlertMobile',
                  'An automatic payment refund failed transiently. Support retry is queued — see the Refunds ledger below.'
                )}
              </AppText>
            </View>
          ) : null}

          {canConfirmCod ? (
            <PrimaryButton
              title={t('payments.confirmCashCollectedBtn', 'Confirm Cash Collected')}
              size="md"
              loading={confirmingCod}
              leftIcon={<Banknote size={16} color={colors.text.onPrimary} />}
              onPress={() => handleConfirmCod()}
              fullWidth
            />
          ) : null}

          {canDownloadInvoice ? (
            <SecondaryButton
              title={t('payments.downloadInvoiceBtn', 'Download Invoice (PDF)')}
              size="md"
              loading={downloadingInvoice}
              leftIcon={<Download size={16} color={colors.brand.text} />}
              onPress={handleDownloadInvoice}
              fullWidth
            />
          ) : null}

          {order.notes ? (
            <View style={styles.infoLine}>
              <StickyNote size={17} color={colors.brand.text} />
              <View style={styles.flexOne}>
                <AppText variant="caption" color={colors.text.muted}>
                  {t('orders.buyerNotesLabel', 'Buyer Notes')}
                </AppText>
                <AppText variant="bodySmall">{order.notes}</AppText>
              </View>
            </View>
          ) : null}
        </AppCard>

        {/* Order Items & Role Actions */}
        <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
          <AppText variant="h3" weight="bold">
            {t('orders.orderItemsCount', { count: items.length })}
          </AppText>

          <View style={styles.itemsStack}>
            {items.map((item) => {
              const prod = item.product_details;
              const imgUrl =
                prod?.images?.find((img) => img.is_primary)?.image ||
                prod?.images?.[0]?.image;
              const itemSt = (item.status || orderStatus).toLowerCase();
              const isBusy = busyItemId === item.id;
              const itemFarmerId =
                item.farmer ||
                (typeof prod?.farmer === 'object' ? prod.farmer?.id : prod?.farmer);
              const unitText = prod?.unit
                ? getUnitLabel(t, prod.unit)
                : t('units.unit', 'unit');

              return (
                <View
                  key={item.id}
                  style={[
                    styles.itemBox,
                    {
                      backgroundColor: colors.background.container,
                      borderColor: colors.border.subtle,
                      borderRadius: radius.lg,
                    },
                  ]}
                >
                  <View style={styles.itemRow}>
                    <View
                      style={[
                        styles.thumb,
                        {
                          backgroundColor: colors.background.elevated,
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      {imgUrl ? (
                        <Image
                          source={{ uri: imgUrl }}
                          style={styles.thumbImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <Leaf size={22} color={colors.brand.text} />
                      )}
                    </View>

                    <View style={styles.flexOne}>
                      <View style={styles.itemHead}>
                        <AppText
                          variant="body"
                          weight="bold"
                          numberOfLines={1}
                          style={styles.flexOne}
                        >
                          {item.product_name ||
                            prod?.name ||
                            t('orders.farmProduceFallback', 'Farm Produce')}
                        </AppText>
                        <AppBadge
                          label={getOrderStatusLabel(t, itemSt)}
                          variant="orderStatus"
                          status={itemSt}
                          size="xs"
                        />
                      </View>

                      <AppText variant="caption" color={colors.text.secondary} tabularNums>
                        {t('orders.qtyEach', {
                          qty: item.quantity,
                          unit: unitText,
                          price: formatCurrency(item.price_at_purchase ?? item.price ?? 0),
                        })}
                      </AppText>

                      <View style={styles.itemPriceRow}>
                        {item.is_prebooking ? (
                          <AppBadge
                            label={t('orders.preBookedBadge', 'Pre-Booked')}
                            variant="warning"
                            size="xs"
                          />
                        ) : (
                          <AppBadge
                            label={t('orders.readyStockBadge', 'Ready Stock')}
                            variant="brand"
                            size="xs"
                          />
                        )}
                        <AppText
                          variant="body"
                          weight="bold"
                          color={colors.brand.text}
                          tabularNums
                        >
                          {formatCurrency(item.subtotal)}
                        </AppText>
                      </View>
                      {paymentMethodNormalized === 'cod' && itemSt === 'delivered' ? (
                        item.cod_collected ? (
                          <AppBadge
                            label={t('payments.cashCollectedBadge', 'Cash Collected')}
                            variant="success"
                            size="xs"
                          />
                        ) : isFarmer ? (
                          <SecondaryButton
                            title={t('payments.confirmCashBtn', 'Confirm Cash')}
                            size="sm"
                            loading={confirmingCod}
                            onPress={() => handleConfirmCod([item.id])}
                          />
                        ) : (
                          <AppBadge
                            label={t(
                              'payments.cashCollectionPendingBadge',
                              'Cash Collection Pending'
                            )}
                            variant="info"
                            size="xs"
                          />
                        )
                      ) : null}
                    </View>
                  </View>

                  {/* Farmer Per-Item Fulfillment Actions */}
                  {isFarmer && (itemSt === 'pending' || itemSt === 'processing' || itemSt === 'shipped') ? (
                    <View
                      style={[
                        styles.itemActionsRow,
                        { borderTopColor: colors.border.subtle },
                      ]}
                    >
                      {itemSt === 'pending' ? (
                        <>
                          <SecondaryButton
                            title={t('common.cancel', 'Cancel')}
                            size="sm"
                            disabled={isBusy}
                            onPress={() =>
                              setConfirmItemAction({
                                item,
                                nextStatus: 'cancelled',
                                title: t('orders.cancelItemTitle', 'Cancel order item?'),
                                description: t('orders.cancelItemDesc', {
                                  item:
                                    item.product_name ||
                                    t('orders.thisItemFallback', 'this item'),
                                  buyer: buyerName,
                                }),
                                destructive: true,
                              })
                            }
                          />
                          <PrimaryButton
                            title={t('orders.acceptOrderBtn', 'Accept Order')}
                            size="sm"
                            loading={isBusy}
                            disabled={isBusy || farmerAcceptBlocked}
                            leftIcon={<Package size={15} color={colors.text.onPrimary} />}
                            onPress={() => handleTransitionItem(item.id, 'processing')}
                            style={styles.flexOne}
                          />
                        </>
                      ) : null}

                      {itemSt === 'processing' ? (
                        <PrimaryButton
                          title={t('orders.markShippedBtn', 'Mark as Shipped')}
                          size="sm"
                          loading={isBusy}
                          leftIcon={<Truck size={15} color={colors.text.onPrimary} />}
                          onPress={() => openDispatchSheet('ship', item)}
                          style={styles.flexOne}
                        />
                      ) : null}

                      {(itemSt === 'processing' || itemSt === 'shipped') ? (
                        <SecondaryButton
                          title={t('shipment.updateTrackingBtn')}
                          size="sm"
                          onPress={() => openDispatchSheet('update', item)}
                        />
                      ) : null}
                    </View>
                  ) : null}

                  {(item.courier_name ||
                    item.tracking_number ||
                    item.tracking_url ||
                    item.dispatched_at ||
                    item.delivered_at ||
                    (item.shipment_events && item.shipment_events.length > 0)) ? (
                    <View
                      style={{
                        marginTop: 8,
                        paddingTop: 8,
                        borderTopWidth: 1,
                        borderTopColor: colors.border.subtle,
                        gap: 4,
                      }}
                    >
                      <AppText variant="caption" weight="bold" color={colors.text.primary}>
                        {t('shipment.sectionTitle')}
                      </AppText>
                      {item.courier_name || item.tracking_number ? (
                        <AppText variant="caption" color={colors.text.secondary} tabularNums>
                          {[item.courier_name, item.tracking_number ? `#${item.tracking_number}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </AppText>
                      ) : null}
                      {item.dispatched_at ? (
                        <AppText variant="caption" color={colors.text.muted} tabularNums>
                          {t('shipment.dispatchedAt', { date: `${formatDate(item.dispatched_at, locale)} ${formatTime(item.dispatched_at, locale)}` })}
                        </AppText>
                      ) : null}
                      {item.delivered_at ? (
                        <AppText variant="caption" color={colors.text.muted} tabularNums>
                          {t('shipment.deliveredAt', { date: `${formatDate(item.delivered_at, locale)} ${formatTime(item.delivered_at, locale)}` })}
                        </AppText>
                      ) : null}
                      {item.tracking_url && isSafeTrackingUrl(item.tracking_url) ? (
                        <SecondaryButton
                          title={t('shipment.openTrackingLink')}
                          size="sm"
                          leftIcon={<ExternalLink size={14} color={colors.brand.text} />}
                          onPress={() => {
                            void Linking.openURL(item.tracking_url!);
                          }}
                        />
                      ) : null}
                    </View>
                  ) : null}

                  {/* Buyer Per-Item Actions */}
                  {!isFarmer ? (
                    <View
                      style={[
                        styles.itemActionsRow,
                        { borderTopColor: colors.border.subtle },
                      ]}
                    >
                      {itemFarmerId ? (
                        <SecondaryButton
                          title={t('orders.chatFarmerBtn', 'Chat Farmer')}
                          size="sm"
                          loading={messaging}
                          leftIcon={<MessageCircle size={15} color={colors.brand.text} />}
                          onPress={() => handleMessageUser(itemFarmerId)}
                        />
                      ) : null}

                      {itemSt === 'shipped' ? (
                        <PrimaryButton
                          title={t('orders.confirmReceivedBtn', 'Confirm Received')}
                          size="sm"
                          loading={isBusy}
                          leftIcon={<CheckCircle2 size={15} color={colors.text.onPrimary} />}
                          onPress={() =>
                            setConfirmItemAction({
                              item,
                              nextStatus: 'delivered',
                              title: t(
                                'orders.confirmDeliveryTitle',
                                'Confirm delivery received?'
                              ),
                              description: t('orders.confirmDeliveryDesc', {
                                item:
                                  item.product_name ||
                                  t('orders.thisProduceFallback', 'this produce'),
                              }),
                            })
                          }
                          style={styles.flexOne}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </AppCard>

        {!isFarmer && (transactions.length > 0 || refunds.length > 0) ? (
          <AppCard variant="elevated" padding="lg" style={styles.sectionCard}>
            <AppText variant="h3" weight="bold">
              {t('payments.ledger.mobileTitle', 'Payment Attempts & Refunds')}
            </AppText>

            {transactions.map((tx) => (
              <View
                key={`tx-${tx.id}`}
                style={[
                  styles.ledgerRow,
                  { backgroundColor: colors.background.container, borderColor: colors.border.subtle, borderRadius: radius.md },
                ]}
              >
                <View style={styles.flexOne}>
                  <View style={styles.paymentRow}>
                    <AppText variant="bodySmall" weight="bold">
                      {tx.provider.toUpperCase()} · {tx.payment_method.toUpperCase()}
                    </AppText>
                    <AppBadge
                      label={getPaymentStatusLabel(t, tx.status)}
                      variant={tx.status === 'paid' ? 'success' : tx.status === 'failed' ? 'danger' : 'neutral'}
                      size="xs"
                    />
                  </View>
                  <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                    {t('payments.ledger.refPrefix', {
                      ref: tx.provider_payment_id || tx.provider_order_id,
                    })}
                  </AppText>
                  {tx.failure_reason ? (
                    <AppText variant="caption" color={colors.status.dangerText}>
                      {tx.failure_reason}
                    </AppText>
                  ) : null}
                </View>
                <AppText variant="bodySmall" weight="bold" tabularNums>
                  {formatCurrency(Number(tx.amount))}
                </AppText>
              </View>
            ))}

            {refunds.map((rf) => (
              <View
                key={`rf-${rf.id}`}
                style={[
                  styles.ledgerRow,
                  { backgroundColor: colors.background.container, borderColor: colors.border.subtle, borderRadius: radius.md },
                ]}
              >
                <View style={styles.flexOne}>
                  <View style={styles.paymentRow}>
                    <AppText variant="bodySmall" weight="bold">
                      {t('refunds.singular', 'Refund')}
                    </AppText>
                    <AppBadge
                      label={getRefundStatusLabel(t, rf.status)}
                      variant={rf.status === 'processed' ? 'success' : rf.status === 'failed' ? 'danger' : 'warning'}
                      size="xs"
                    />
                  </View>
                  <AppText variant="caption" color={colors.text.muted}>
                    {rf.reason ||
                      t('refunds.cancellationMobileFallback', 'Cancellation refund')}
                    {rf.provider_refund_id ? ` • ${rf.provider_refund_id}` : ''}
                  </AppText>
                  {rf.failure_reason ? (
                    <AppText variant="caption" color={colors.status.dangerText}>
                      {rf.failure_reason}
                    </AppText>
                  ) : null}
                </View>
                <AppText variant="bodySmall" weight="bold" color={colors.brand.text} tabularNums>
                  {formatCurrency(Number(rf.amount))}
                </AppText>
              </View>
            ))}
          </AppCard>
        ) : null}

        {statusHistory.length > 0 ? (
          <AppCard variant="default" padding="lg" style={styles.sectionCard}>
            <AppText variant="h3" weight="bold">
              {t('orders.activityHistoryTitle', 'Activity History')}
            </AppText>
            <View style={styles.historyList}>
              {statusHistory.map((entry) => (
                <View key={entry.id} style={styles.historyRow}>
                  <View
                    style={[
                      styles.historyDot,
                      { backgroundColor: colors.brand.primary },
                    ]}
                  />
                  <View style={styles.flexOne}>
                    <AppText variant="bodySmall" weight="semibold">
                      {getOrderStatusLabel(t, entry.new_status)}
                      {entry.changed_by_name
                        ? ` • ${t('orders.auditEntryBy', { name: entry.changed_by_name })}`
                        : ''}
                    </AppText>
                    <AppText variant="caption" color={colors.text.muted}>
                      {t('orders.dateAtTime', {
                        date: formatDate(entry.timestamp, locale),
                        time: formatTime(entry.timestamp, locale),
                      })}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
          </AppCard>
        ) : null}

        {!isFarmer && items.length > 0 ? (
          <SecondaryButton
            title={t('orders.reorderToBasketBtn', 'Reorder Items to Basket')}
            size="lg"
            loading={reordering}
            leftIcon={<RefreshCw size={16} color={colors.brand.text} />}
            onPress={handleReorder}
          />
        ) : null}

        {!isFarmer && (orderStatus === 'pending' || orderStatus === 'processing') ? (
          <SecondaryButton
            title={t('orders.cancelEntireOrderBtn', 'Cancel Entire Order')}
            size="lg"
            onPress={() => setConfirmCancelOrder(true)}
          />
        ) : null}
      </ScrollView>

      <BottomSheet
        visible={Boolean(reorderResult)}
        onClose={() => setReorderResult(null)}
        title={t('orders.reorderSummaryTitle', 'Reorder Summary')}
        subtitle={reorderResult?.order_number}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <SecondaryButton
              title={t('common.close', 'Close')}
              size="md"
              onPress={() => setReorderResult(null)}
              style={{ flex: 1 }}
            />
            {reorderResult &&
            (reorderResult.added_count > 0 ||
              reorderResult.skipped_items.some((s) => s.reason_code === 'already_in_cart')) ? (
              <PrimaryButton
                title={t('orders.reviewBasketBtn', 'Review Basket')}
                size="md"
                onPress={() => {
                  setReorderResult(null);
                  router.push('/cart');
                }}
                style={{ flex: 1 }}
              />
            ) : null}
          </View>
        }
      >
        {reorderResult ? (
          <ScrollView style={{ paddingHorizontal: 20, maxHeight: 380 }}>
            <AppText variant="bodySmall" weight="semibold" style={{ marginBottom: 12 }}>
              {reorderResult.message}
            </AppText>

            {reorderResult.added_items.length > 0 ? (
              <View style={{ gap: 8, marginBottom: 14 }}>
                <AppText variant="label" weight="bold" color={colors.text.secondary}>
                  {t('orders.addedToBasketCaps', {
                    count: reorderResult.added_items.length,
                  })}
                </AppText>
                {reorderResult.added_items.map((it) => (
                  <View
                    key={`re-added-${it.product_id}`}
                    style={{
                      padding: 10,
                      borderRadius: radius.md,
                      backgroundColor: colors.background.container,
                      borderWidth: 1,
                      borderColor: colors.border.subtle,
                    }}
                  >
                    <AppText variant="bodySmall" weight="bold">
                      {it.product_name}
                    </AppText>
                    <AppText variant="caption" color={colors.text.secondary}>
                      {t('orders.addedQtyMobileLine', {
                        added: it.added_quantity ?? 0,
                        unit: it.unit ? getUnitLabel(t, it.unit) : '',
                        total: it.final_cart_quantity ?? 0,
                      })}
                      {it.quantity_adjusted
                        ? ` • ${t('orders.requestedQtySuffix', { qty: it.requested_quantity }).replace(/^\s*·\s*/, '')}`
                        : ''}
                    </AppText>
                    {it.price_changed && it.previous_price && it.current_price ? (
                      <AppText variant="caption" color={colors.status.warningText}>
                        {t('orders.priceUpdatedLine', {
                          prev: formatCurrency(Number(it.previous_price)),
                          curr: formatCurrency(Number(it.current_price)),
                        })}
                      </AppText>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            {reorderResult.skipped_items.length > 0 ? (
              <View style={{ gap: 8, marginBottom: 12 }}>
                <AppText variant="label" weight="bold" color={colors.status.dangerText}>
                  {t('orders.skippedCaps', {
                    count: reorderResult.skipped_items.length,
                  })}
                </AppText>
                {reorderResult.skipped_items.map((it) => (
                  <View
                    key={`re-skip-${it.product_id}`}
                    style={{
                      padding: 10,
                      borderRadius: radius.md,
                      backgroundColor: colors.status.dangerMuted,
                    }}
                  >
                    <AppText variant="bodySmall" weight="bold">
                      {t('orders.skippedQtyLabel', {
                        name: it.product_name,
                        qty: it.requested_quantity,
                      })}
                    </AppText>
                    <AppText variant="caption" color={colors.status.dangerText}>
                      {it.reason ||
                        t('orders.currentlyUnavailable', 'Currently unavailable.')}
                    </AppText>
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={Boolean(dispatchSheet)}
        onClose={() => setDispatchSheet(null)}
        title={
          dispatchSheet?.mode === 'ship'
            ? t('shipment.dispatchModalTitle')
            : t('shipment.updateModalTitle')
        }
        subtitle={dispatchSheet?.item.product_name}
        footer={
          <PrimaryButton
            title={
              dispatchSheet?.mode === 'ship'
                ? t('shipment.confirmShipBtn')
                : t('shipment.saveTrackingBtn')
            }
            loading={savingShipment}
            onPress={submitDispatchSheet}
            fullWidth
          />
        }
      >
        <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
          <AppInput
            label={t('shipment.courierLabel')}
            placeholder={t('shipment.courierPlaceholder')}
            value={courierInput}
            onChangeText={setCourierInput}
          />
          <AppInput
            label={t('shipment.trackingNumberLabel')}
            placeholder={t('shipment.trackingNumberPlaceholder')}
            value={trackingNoInput}
            onChangeText={setTrackingNoInput}
          />
          <AppInput
            label={t('shipment.trackingUrlLabel')}
            placeholder={t('shipment.trackingUrlPlaceholder')}
            value={trackingUrlInput}
            onChangeText={(v) => {
              setTrackingUrlInput(v);
              if (shipmentUrlError) setShipmentUrlError(null);
            }}
            error={shipmentUrlError || undefined}
            autoCapitalize="none"
          />
          <AppInput
            label={t('shipment.notesLabel')}
            placeholder={t('shipment.notesPlaceholder')}
            value={shipmentNotesInput}
            onChangeText={setShipmentNotesInput}
            multiline
          />
        </ScrollView>
      </BottomSheet>

      <ConfirmationDialog
        visible={confirmCancelOrder}
        title={t('orders.cancelDialogMobileTitle', 'Cancel this order?')}
        description={t(
          'orders.cancelDialogMobileDesc',
          'Are you sure you want to cancel this order? Unshipped reserved quantities will be restored, and any already-paid items will be queued for refund.'
        )}
        confirmLabel={t('orders.cancelOrderBtn', 'Cancel Order')}
        destructive
        loading={cancellingOrder}
        onConfirm={handleCancelOrder}
        onCancel={() => setConfirmCancelOrder(false)}
      />

      <ConfirmationDialog
        visible={Boolean(confirmItemAction)}
        title={
          confirmItemAction?.title ||
          t('orders.updateItemStatusTitle', 'Update item status?')
        }
        description={confirmItemAction?.description || ''}
        confirmLabel={t('common.confirm', 'Confirm')}
        destructive={confirmItemAction?.destructive}
        loading={busyItemId !== null}
        onConfirm={() => {
          if (confirmItemAction) {
            handleTransitionItem(confirmItemAction.item.id, confirmItemAction.nextStatus);
          }
        }}
        onCancel={() => setConfirmItemAction(null)}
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
  sectionCard: {
    gap: 12,
  },
  topStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 6,
  },
  stepCol: {
    flex: 1,
    gap: 6,
  },
  stepTrackRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: {
    flex: 1,
    height: 2,
    marginHorizontal: 4,
  },
  cancelledPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
  },
  buyerCard: {
    gap: 8,
  },
  buyerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flexOne: {
    flex: 1,
  },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  paymentDesc: {
    marginTop: 4,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderWidth: 1,
  },
  itemsStack: {
    gap: 12,
  },
  itemBox: {
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    gap: 12,
  },
  thumb: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  itemActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  historyList: {
    gap: 10,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  historyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
});
