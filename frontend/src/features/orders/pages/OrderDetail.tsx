import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Modal,
  OrderStatusBadge,
  PageHeader,
  QualityBadge,
  Skeleton,
  WorkspacePage,
  WorkspaceState,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useCart } from '@/features/buyer';
import { chatService } from '@/features/chat/services/chatService';
import { orderService, PaymentGatewayModal } from '@/features/orders';
import type { ReorderResult } from '@/features/orders/services/orderService';
import { useSEO } from '@/hooks';
import {
  extractApiErrorMessage,
  formatCurrencyINR,
  formatDate,
  parseNumericValue,
  resolveMediaUrl,
} from '@/lib/utils';
import { getFadeUpMotion } from '@/styles/motion';
import type { Order, PaymentSession } from '@/types';
import { OrderTimeline } from '../components/OrderTimeline';
import {
  getOrderDisplayNumber,
  getPaymentMethodLabel,
  getPaymentStatusMeta,
  getPrimaryFarmerUserId,
  isFarmerAcceptBlocked,
} from '../utils/orderHelpers';

const DetailProductThumb: React.FC<{ src?: string | null; alt: string }> = ({
  src,
  alt,
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolved = resolveMediaUrl(src);
  const showImage = Boolean(resolved) && failedUrl !== resolved;

  return (
    <div className="h-16 w-16 min-[600px]:h-20 min-[600px]:w-20 rounded-[var(--radius-media)] bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center shrink-0">
      {showImage && resolved ? (
        <img
          src={resolved}
          alt={alt}
          loading="lazy"
          onError={() => setFailedUrl(resolved)}
          className="h-full w-full object-cover"
        />
      ) : (
        <AppIcon name="package" size="md" className="text-on-surface-variant" />
      )}
    </div>
  );
};

const DetailBuyerAvatar: React.FC<{ src?: string | null; name: string }> = ({
  src,
  name,
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const resolved = resolveMediaUrl(src);
  const showImage = Boolean(resolved) && failedUrl !== resolved;

  return (
    <div className="h-12 w-12 rounded-full bg-primary-container border border-outline-variant flex items-center justify-center type-title text-on-primary-container overflow-hidden shrink-0">
      {showImage && resolved ? (
        <img
          src={resolved}
          alt={name}
          onError={() => setFailedUrl(resolved)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{(name || 'B').charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
};

const OrderDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const isFarmer = user?.user_type === 'farmer';
  const isAdmin = user?.user_type === 'admin';

  useSEO({ title: `Order Details #${id} | Farmket` });

  const [order, setOrder] = useState<Order | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [settledKey, setSettledKey] = useState('');
  const [fetchErrorState, setFetchErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [updatingItem, setUpdatingItem] = useState<number | null>(null);
  const [activePaymentSession, setActivePaymentSession] = useState<PaymentSession | null>(null);
  const [retryingPayment, setRetryingPayment] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [retryingRefundId, setRetryingRefundId] = useState<number | null>(null);
  const [confirmingCod, setConfirmingCod] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [reorderResult, setReorderResult] = useState<ReorderResult | null>(null);

  const numericId = Number(id);
  const requestKey = `${id ?? 'none'}:${retryCount}`;
  const loading = Boolean(id) && Number.isFinite(numericId) && settledKey !== requestKey;
  const fetchError =
    fetchErrorState?.key === requestKey ? fetchErrorState.message : null;

  useEffect(() => {
    if (!id || !Number.isFinite(numericId)) return;
    let cancelled = false;

    const loadOrder = async () => {
      try {
        const fetched = await orderService.getOrder(numericId);
        if (!cancelled) {
          setOrder(fetched);
          setFetchErrorState(null);
        }
      } catch (err) {
        if (!cancelled) {
          const message = extractApiErrorMessage(err, 'Order not found.');
          setFetchErrorState({ key: requestKey, message });
          toast.error(message);
        }
      } finally {
        if (!cancelled) {
          setSettledKey(requestKey);
        }
      }
    };

    void loadOrder();
    return () => {
      cancelled = true;
    };
  }, [id, numericId, requestKey]);

  const handleCancelConfirm = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      const updated = await orderService.cancelOrder(order.id);
      setOrder(updated);
      toast.success('Order cancelled successfully.');
      setIsCancelDialogOpen(false);
    } catch (err) {
      toast.error(
        extractApiErrorMessage(
          err,
          'Cannot cancel this order at its current fulfillment stage.'
        )
      );
    } finally {
      setCancelling(false);
    }
  };

  const handleItemTransition = async (itemId: number, newStatus: string) => {
    setUpdatingItem(itemId);
    try {
      await orderService.updateItemStatus(itemId, newStatus);
      toast.success(
        newStatus === 'processing'
          ? 'Item accepted for processing.'
          : newStatus === 'shipped'
          ? 'Item marked as dispatched.'
          : newStatus === 'delivered'
          ? 'Delivery confirmed.'
          : `Item updated to ${newStatus}.`
      );
      setRetryCount((prev) => prev + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to update item status.'));
    } finally {
      setUpdatingItem(null);
    }
  };

  const handleStartChat = async (targetUserId?: number | null) => {
    if (!targetUserId) {
      navigate('/messages');
      return;
    }
    try {
      const conv = await chatService.getOrCreateConversation(targetUserId);
      navigate(`/messages?conversation=${conv.id}`);
    } catch {
      navigate(`/messages?user=${targetUserId}`);
    }
  };

  const handleRetryPayment = async () => {
    if (!order) return;
    setRetryingPayment(true);
    try {
      const updated = await orderService.retryPayment(order.id);
      setOrder(updated);
      if (updated.payment_session) {
        setActivePaymentSession(updated.payment_session);
      }
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to initiate payment session.'));
    } finally {
      setRetryingPayment(false);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!order) return;
    setDownloadingInvoice(true);
    try {
      await orderService.downloadInvoicePdf(order.id, order.invoice_number);
      toast.success('Invoice PDF downloaded.');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to download invoice PDF.'));
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const handleRetryRefund = async (refundId: number) => {
    setRetryingRefundId(refundId);
    try {
      await orderService.retryFailedRefund(refundId);
      toast.success('Refund retried and updated.');
      setRetryCount((prev) => prev + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to retry refund.'));
    } finally {
      setRetryingRefundId(null);
    }
  };

  const handleConfirmCodCollection = async (itemIds?: number[]) => {
    if (!order) return;
    setConfirmingCod(true);
    try {
      const updated = await orderService.confirmCodPayment(order.id, itemIds);
      setOrder(updated);
      toast.success(
        updated.payment_status === 'paid'
          ? 'Cash collection confirmed. Final invoice issued.'
          : 'Cash collection confirmed for delivered items.'
      );
      setRetryCount((prev) => prev + 1);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to confirm COD collection.'));
    } finally {
      setConfirmingCod(false);
    }
  };

  const handleReorder = async () => {
    if (!order || reordering) return;
    setReordering(true);
    try {
      const result = await orderService.reorderOrder(order.id);
      setReorderResult(result);
      if (result.added_count > 0) {
        await refreshCart();
        if (result.status === 'reordered') {
          toast.success(result.message);
        } else {
          toast.info(result.message);
        }
      } else {
        toast.warning(result.message);
      }
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Unable to reorder items from this order right now.'));
    } finally {
      setReordering(false);
    }
  };

  const backLink = isAdmin
    ? '/dashboard/admin/orders'
    : isFarmer
    ? '/farmer/orders'
    : '/dashboard/orders';
  const buyer = order?.buyer_details;
  const primaryFarmerId = useMemo(
    () => (order ? getPrimaryFarmerUserId(order) : null),
    [order]
  );

  if (loading) {
    return (
      <WorkspacePage
        role="status"
        aria-busy="true"
        aria-label="Loading order details"
        gap="sm"
      >
        <Skeleton rounded="sm" className="h-10 w-56 max-w-full" />
        <Skeleton rounded="card" className="h-44 w-full" />
        <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-6)]">
          <Skeleton rounded="card" className="min-[840px]:col-span-7 h-56 w-full" />
          <Skeleton rounded="card" className="min-[840px]:col-span-5 h-56 w-full" />
        </div>
      </WorkspacePage>
    );
  }

  if (!order || fetchError) {
    return (
      <WorkspacePage>
        <WorkspaceState maxWidth="sm">
          <ErrorState
            tone="error"
            title="Order Not Found"
            description={
              fetchError ||
              'The requested order does not exist or you do not have permission to view it.'
            }
            onRetry={() => setRetryCount((prev) => prev + 1)}
            action={
              <Button variant="outline" onClick={() => navigate(backLink)}>
                Back to Orders
              </Button>
            }
          />
        </WorkspaceState>
      </WorkspacePage>
    );
  }

  const hasPrebooking = order.items.some((item) => item.is_prebooking);
  const buyerName =
    buyer?.full_name || buyer?.username || `Customer #${order.buyer}`;
  const paymentMeta = getPaymentStatusMeta(order.payment_status, order.payment_method);
  const paymentMethodNormalized = (order.payment_method || 'cod').toLowerCase();
  const paymentStatusNormalized = (order.payment_status || 'unpaid').toLowerCase();
  const canPayOnline =
    !isFarmer &&
    !isAdmin &&
    (paymentMethodNormalized === 'online' || paymentMethodNormalized === 'upi') &&
    ['pending_payment', 'failed', 'unpaid'].includes(paymentStatusNormalized) &&
    !['cancelled', 'delivered'].includes(order.status);
  const canDownloadInvoice =
    (!isFarmer || isAdmin) &&
    ['paid', 'partially_refunded', 'refunded'].includes(paymentStatusNormalized);
  const farmerAcceptBlocked = isFarmer && isFarmerAcceptBlocked(order);
  const refundedNumeric = parseNumericValue(order.refunded_amount);
  const transactions = order.transactions ?? [];
  const refunds = order.refunds ?? [];
  const hasFailedRefund = refunds.some((r) => r.status === 'failed');
  const uncollectedDeliveredItems = order.items.filter(
    (it) => it.status === 'delivered' && !it.cod_collected
  );
  const canConfirmCodCollection =
    (isFarmer || isAdmin) &&
    paymentMethodNormalized === 'cod' &&
    paymentStatusNormalized === 'cod_pending' &&
    uncollectedDeliveredItems.length > 0;

  return (
    <WorkspacePage>
      <PageHeader
        backLink={{
          to: backLink,
          label: isAdmin
            ? 'Back to Platform Orders'
            : isFarmer
            ? 'Back to Received Orders'
            : 'Back to My Orders',
        }}
        title={getOrderDisplayNumber(order)}
        description={`Placed on ${formatDate(order.created_at, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })} · Farm-direct fulfillment`}
        badge={
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            <OrderStatusBadge status={order.status} />
            <Badge variant={paymentMeta.variant} size="sm" autoIcon={false}>
              {paymentMeta.label}
            </Badge>
            {hasPrebooking && (
              <Badge variant="submitted" size="sm" autoIcon={false}>
                Pre-booking
              </Badge>
            )}
          </div>
        }
        actions={
          <div className="flex items-center gap-[var(--space-2)] min-[600px]:gap-[var(--space-3)] flex-wrap">
            {canPayOnline && (
              <Button
                variant="primary"
                size="md"
                isLoading={retryingPayment}
                onClick={handleRetryPayment}
                leftIcon={<AppIcon name="credit-card" size="sm" />}
                className="print:hidden"
              >
                {paymentStatusNormalized === 'failed' ? 'Retry Payment' : 'Pay Now'}
              </Button>
            )}

            {canConfirmCodCollection && (
              <Button
                variant="primary"
                size="md"
                isLoading={confirmingCod}
                onClick={() => handleConfirmCodCollection()}
                leftIcon={<AppIcon name="wallet" size="sm" />}
                className="print:hidden"
              >
                Confirm Cash Collected
              </Button>
            )}

            {canDownloadInvoice && (
              <Button
                variant="primary"
                size="md"
                isLoading={downloadingInvoice}
                onClick={handleDownloadInvoice}
                leftIcon={<AppIcon name="download" size="sm" />}
                className="print:hidden"
              >
                Download Invoice (PDF)
              </Button>
            )}

            {!isFarmer && !isAdmin && order.items.length > 0 && (
              <Button
                variant="tonal"
                size="md"
                isLoading={reordering}
                onClick={handleReorder}
                leftIcon={<AppIcon name="refresh" size="sm" />}
                className="print:hidden"
              >
                Reorder Items
              </Button>
            )}

            <Button
              variant="outline"
              size="md"
              onClick={() => window.print()}
              leftIcon={<AppIcon name="printer" size="sm" />}
              className="print:hidden"
            >
              Print Receipt
            </Button>

            {isFarmer && buyer && (
              <Button
                variant="primary"
                size="md"
                onClick={() => handleStartChat(buyer.id)}
                leftIcon={<AppIcon name="chat" size="sm" />}
                className="print:hidden"
              >
                Message Buyer
              </Button>
            )}

            {!isFarmer && !isAdmin && primaryFarmerId && (
              <Button
                variant="tonal"
                size="md"
                onClick={() => handleStartChat(primaryFarmerId)}
                leftIcon={<AppIcon name="chat" size="sm" />}
                className="print:hidden"
              >
                Message Grower
              </Button>
            )}

            {!isFarmer && !isAdmin && ['pending', 'processing'].includes(order.status) && (
              <Button
                variant="danger"
                size="md"
                onClick={() => setIsCancelDialogOpen(true)}
                className="print:hidden"
              >
                Cancel Order
              </Button>
            )}
          </div>
        }
      />

      <OrderTimeline order={order} />

      {(!isFarmer || isAdmin) && hasFailedRefund && (
        <Alert variant="danger" title="Gateway Refund Failed">
          {isAdmin
            ? 'One or more gateway refunds failed after cancellation. Review the Refunds ledger below and click "Retry Refund" to re-process using the original idempotency key.'
            : 'Cancelled items were restored to inventory, but the automatic payment refund failed transiently. Our team has queued this refund for manual retry; please check the Refunds ledger below.'}
        </Alert>
      )}

      <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-6)] items-stretch">
        <motion.div
          {...getFadeUpMotion(shouldReduceMotion, 0.06)}
          className="min-[840px]:col-span-7 flex"
        >
          <Card
            variant="default"
            className="w-full p-[var(--space-5)] min-[600px]:p-[var(--space-6)] flex flex-col justify-between gap-[var(--space-5)]"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] pb-[var(--space-4)] border-b border-outline-variant mb-[var(--space-5)]">
                <div className="flex items-center gap-[var(--space-2)]">
                  <AppIcon name="user" size="sm" className="text-primary" />
                  <h3 className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                    {isFarmer
                      ? 'Buyer Customer Profile'
                      : 'Recipient & Delivery Information'}
                  </h3>
                </div>
                {buyer && (
                  <Badge variant="default" size="sm" autoIcon={false}>
                    Registered Buyer
                  </Badge>
                )}
              </div>

              <div className="flex items-start gap-[var(--space-4)] min-w-0">
                <DetailBuyerAvatar src={buyer?.profile_picture} name={buyerName} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-[var(--space-2)] flex-wrap">
                    <h4 className="type-title text-on-surface m-0 break-words">
                      {buyerName}
                    </h4>
                    {isFarmer && buyer && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleStartChat(buyer.id)}
                        leftIcon={<AppIcon name="chat" size="xs" />}
                        className="min-h-8 h-8 px-[var(--space-3)] print:hidden"
                      >
                        Direct Chat
                      </Button>
                    )}
                  </div>

                  {buyer?.company_name && (
                    <p className="type-caption text-on-surface-variant flex items-center gap-1.5 mt-1 mb-0">
                      <AppIcon name="building" size="xs" className="shrink-0" />
                      <span>{buyer.company_name}</span>
                    </p>
                  )}
                  <p className="type-caption text-on-surface-variant mt-0.5 mb-0">
                    @{buyer?.username || 'buyer'}
                  </p>

                  <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-2)] mt-[var(--space-4)] pt-[var(--space-3)] border-t border-outline-variant">
                    {buyer?.email && (
                      <a
                        href={`mailto:${buyer.email}`}
                        className="inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] min-[600px]:min-h-8 type-caption text-on-surface-variant hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
                      >
                        <AppIcon name="mail" size="xs" className="shrink-0" />
                        <span className="truncate">{buyer.email}</span>
                      </a>
                    )}
                    {buyer?.phone_number && (
                      <a
                        href={`tel:${buyer.phone_number}`}
                        className="inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] min-[600px]:min-h-8 type-caption text-on-surface-variant hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
                      >
                        <AppIcon name="phone" size="xs" className="shrink-0" />
                        <span className="truncate">{buyer.phone_number}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-[var(--space-5)] pt-[var(--space-4)] border-t border-outline-variant">
                <div className="flex items-start gap-[var(--space-3)]">
                  <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant flex items-center justify-center text-primary shrink-0">
                    <AppIcon name="map-pin" size="nav" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-label text-on-surface m-0">
                      Delivery Destination Address
                    </p>
                    <p className="type-body text-on-surface-variant mt-0.5 mb-0 break-words">
                      {order.delivery_address || 'Standard Registered Address'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {order.notes && (
              <div className="p-[var(--space-4)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant type-caption">
                <div className="flex items-center gap-1.5 font-medium text-on-surface mb-[var(--space-1)]">
                  <AppIcon name="clipboard" size="xs" className="text-primary shrink-0" />
                  <span>Buyer Notes &amp; Instructions:</span>
                </div>
                <p className="text-on-surface-variant m-0 break-words">{order.notes}</p>
              </div>
            )}
          </Card>
        </motion.div>

        <motion.div
          {...getFadeUpMotion(shouldReduceMotion, 0.1)}
          className="min-[840px]:col-span-5 flex"
        >
          <Card
            variant="default"
            className="w-full p-[var(--space-5)] min-[600px]:p-[var(--space-6)] flex flex-col justify-between gap-[var(--space-5)]"
          >
            <div>
              <div className="flex items-center gap-[var(--space-2)] pb-[var(--space-4)] border-b border-outline-variant mb-[var(--space-5)]">
                <AppIcon name="credit-card" size="sm" className="text-primary" />
                <h3 className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                  Settlement &amp; Order Summary
                </h3>
              </div>

              <div className="space-y-[var(--space-4)]">
                <div className="flex items-center justify-between gap-[var(--space-3)] p-[var(--space-4)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant">
                  <div className="flex items-center gap-[var(--space-3)] min-w-0">
                    <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-surface border border-outline-variant flex items-center justify-center text-primary shrink-0">
                      <AppIcon
                        name={
                          order.payment_method?.toLowerCase() === 'cod'
                            ? 'wallet'
                            : order.payment_method?.toLowerCase() === 'upi'
                            ? 'smartphone'
                            : 'credit-card'
                        }
                        size="nav"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                        Payment Method
                      </p>
                      <p className="type-label text-on-surface m-0 truncate">
                        {getPaymentMethodLabel(order.payment_method)}
                      </p>
                    </div>
                  </div>
                  <Badge variant={paymentMeta.variant} size="sm" autoIcon={false}>
                    {paymentMeta.label}
                  </Badge>
                </div>

                <div className="space-y-[var(--space-2)] pt-[var(--space-1)] type-caption">
                  <div className="flex justify-between gap-[var(--space-2)] text-on-surface-variant">
                    <span>Produce Items Subtotal</span>
                    <span className="font-medium text-on-surface tabular-nums">
                      {formatCurrencyINR(order.total_amount)}
                    </span>
                  </div>
                  {(!isFarmer || isAdmin) && order.invoice_number && (
                    <div className="flex justify-between gap-[var(--space-2)] text-on-surface-variant">
                      <span>Invoice Number</span>
                      <span className="font-medium text-on-surface tabular-nums">
                        {order.invoice_number}
                      </span>
                    </div>
                  )}
                  {order.paid_at && (
                    <div className="flex justify-between gap-[var(--space-2)] text-on-surface-variant">
                      <span>Payment Confirmed</span>
                      <span className="font-medium text-on-surface tabular-nums">
                        {formatDate(order.paid_at)}
                      </span>
                    </div>
                  )}
                  {refundedNumeric > 0 && (!isFarmer || isAdmin) && (
                    <div className="flex justify-between gap-[var(--space-2)] text-on-surface-variant">
                      <span>Refunded Amount</span>
                      <span className="font-medium text-primary tabular-nums">
                        {formatCurrencyINR(refundedNumeric)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-[var(--space-2)] text-on-surface-variant">
                    <span>Logistics &amp; Delivery</span>
                    <span className="font-medium text-on-surface">
                      Direct with Producer
                    </span>
                  </div>
                  <div className="border-t border-outline-variant pt-[var(--space-3)] flex justify-between items-baseline gap-[var(--space-2)]">
                    <span className="type-caption font-medium text-on-surface-variant uppercase tracking-wider">
                      {isFarmer ? 'Total Earnings' : 'Order Total'}
                    </span>
                    <span className="type-display text-primary tabular-nums">
                      {formatCurrencyINR(order.total_amount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {isFarmer ? (
              <Alert
                variant={
                  farmerAcceptBlocked
                    ? 'warning'
                    : paymentStatusNormalized === 'paid' || paymentStatusNormalized === 'legacy_unverified'
                    ? 'success'
                    : 'info'
                }
              >
                {farmerAcceptBlocked
                  ? 'Buyer digital payment is still pending. Acceptance and shipping are locked until verified.'
                  : paymentStatusNormalized === 'paid'
                  ? 'Payment verified. You can proceed with processing and dispatch.'
                  : paymentMeta.description}
              </Alert>
            ) : (
              <div className="p-[var(--space-4)] rounded-[var(--radius-panel)] bg-primary-container text-on-primary-container border border-outline-variant type-caption">
                <span className="font-medium">{paymentMeta.label}: </span>
                {paymentMeta.description}
              </div>
            )}
          </Card>
        </motion.div>
      </div>

      <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.14)}>
        <Card
          variant="default"
          className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)]"
        >
          <div className="flex items-center justify-between mb-[var(--space-4)] pb-[var(--space-4)] border-b border-outline-variant">
            <div>
              <h2 className="type-title text-on-surface m-0">
                {isFarmer ? 'Harvested Items to Fulfill' : 'Purchased Farm Items'}
              </h2>
              <p className="type-caption text-on-surface-variant mt-0.5 mb-0">
                {order.items.length} {order.items.length === 1 ? 'item' : 'items'} in this order
              </p>
            </div>
          </div>

          <div className="divide-y divide-outline-variant">
            {order.items.map((item) => {
              const productImg = item.product_details?.images?.[0]?.image;
              const isPrebooking = item.is_prebooking;
              const growth = item.crop_growth_details;
              const isUpdating = updatingItem === item.id;
              const unitPrice = parseNumericValue(item.price_at_purchase || item.price);
              const itemSubtotal =
                item.subtotal > 0 ? item.subtotal : item.quantity * unitPrice;

              return (
                <div
                  key={item.id}
                  className="py-[var(--space-5)] first:pt-[var(--space-2)] last:pb-[var(--space-2)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]"
                >
                  <div className="flex items-start gap-[var(--space-4)] min-w-0">
                    <DetailProductThumb
                      src={productImg}
                      alt={item.product_name || 'Produce'}
                    />

                    <div className="min-w-0 space-y-[var(--space-1)]">
                      <div className="flex items-center gap-[var(--space-2)] flex-wrap">
                        <h4 className="type-subtitle text-on-surface m-0">
                          {item.product_name || `Product #${item.product}`}
                        </h4>
                        {isPrebooking && (
                          <Badge variant="submitted" size="sm" autoIcon={false}>
                            Pre-booking
                          </Badge>
                        )}
                        <QualityBadge
                          isOrganic={Boolean(item.product_details?.is_organic)}
                        />
                      </div>

                      <p className="type-caption text-on-surface-variant m-0 tabular-nums">
                        Quantity:{' '}
                        <strong className="font-medium text-on-surface">
                          {item.quantity}
                        </strong>{' '}
                        {item.product_details?.unit || 'units'} ×{' '}
                        {formatCurrencyINR(unitPrice)}
                      </p>

                      {isPrebooking && growth && (
                        <div className="mt-[var(--space-2)] p-[var(--space-3)] rounded-[var(--radius-input)] bg-surface-container border border-outline-variant type-caption text-on-surface-variant flex items-center gap-[var(--space-4)] flex-wrap">
                          <span>
                            Current Growth Stage:{' '}
                            <strong className="capitalize font-medium text-primary">
                              {growth.current_stage || 'Growing'}
                            </strong>
                          </span>
                          {growth.expected_harvest_date && (
                            <span className="flex items-center gap-1.5">
                              <AppIcon name="calendar" size="xs" className="shrink-0" />
                              <span>
                                Expected Harvest:{' '}
                                <strong className="font-medium text-on-surface tabular-nums">
                                  {formatDate(growth.expected_harvest_date)}
                                </strong>
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-row min-[600px]:flex-col items-center min-[600px]:items-end justify-between min-[600px]:justify-center gap-[var(--space-3)] shrink-0 border-t min-[600px]:border-t-0 border-outline-variant pt-[var(--space-3)] min-[600px]:pt-0">
                    <div className="text-left min-[600px]:text-right">
                      <p className="type-caption text-on-surface-variant uppercase tracking-wider font-medium m-0">
                        Subtotal
                      </p>
                      <p className="type-title text-on-surface tabular-nums m-0">
                        {formatCurrencyINR(itemSubtotal)}
                      </p>
                    </div>

                    <div className="flex items-center gap-[var(--space-2)] flex-wrap print:hidden">
                      <span className="inline-flex items-center gap-1 min-h-7 px-[var(--space-3)] rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant type-caption capitalize text-on-surface-variant">
                        Status:{' '}
                        <strong className="font-medium text-on-surface">{item.status}</strong>
                      </span>

                      {!isFarmer && !isAdmin && item.farmer && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStartChat(item.farmer)}
                          leftIcon={<AppIcon name="chat" size="sm" />}
                        >
                          Message Grower
                        </Button>
                      )}

                      {paymentMethodNormalized === 'cod' && item.status === 'delivered' && (
                        item.cod_collected ? (
                          <Badge variant="success" size="sm" autoIcon={false}>
                            Cash Collected
                          </Badge>
                        ) : (isFarmer || isAdmin) ? (
                          <Button
                            size="sm"
                            variant="outline"
                            isLoading={confirmingCod}
                            onClick={() => handleConfirmCodCollection([item.id])}
                            leftIcon={<AppIcon name="wallet" size="sm" />}
                          >
                            Confirm Cash
                          </Button>
                        ) : (
                          <Badge variant="info" size="sm" autoIcon={false}>
                            Cash Collection Pending
                          </Badge>
                        )
                      )}

                      {isFarmer && item.status === 'pending' && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={farmerAcceptBlocked}
                          title={
                            farmerAcceptBlocked
                              ? 'Awaiting verified buyer payment before acceptance'
                              : undefined
                          }
                          isLoading={isUpdating}
                          onClick={() => handleItemTransition(item.id, 'processing')}
                          leftIcon={<AppIcon name="check" size="sm" />}
                        >
                          Accept Order
                        </Button>
                      )}

                      {isFarmer && item.status === 'processing' && (
                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={isUpdating}
                          onClick={() => handleItemTransition(item.id, 'shipped')}
                          leftIcon={<AppIcon name="truck" size="sm" />}
                        >
                          Mark as Shipped
                        </Button>
                      )}

                      {!isFarmer && !isAdmin && item.status === 'shipped' && (
                        <Button
                          size="sm"
                          variant="primary"
                          isLoading={isUpdating}
                          onClick={() => handleItemTransition(item.id, 'delivered')}
                          leftIcon={<AppIcon name="check-circle" size="sm" />}
                        >
                          Confirm Received
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </motion.div>

      {(!isFarmer || isAdmin) && (transactions.length > 0 || refunds.length > 0) && (
        <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.18)}>
          <Card variant="default" className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-5)]">
            <div className="flex items-center justify-between gap-2 pb-[var(--space-3)] border-b border-outline-variant">
              <div>
                <h2 className="type-title text-on-surface m-0">Payment Transactions &amp; Refunds</h2>
                <p className="type-caption text-on-surface-variant m-0 mt-0.5">
                  Gateway attempts, verified payment references, and refund activity.
                </p>
              </div>
              <Badge variant={paymentMeta.variant} size="sm" autoIcon={false}>
                {paymentMeta.label}
              </Badge>
            </div>

            {transactions.length > 0 && (
              <div className="space-y-[var(--space-2)]">
                <h3 className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                  Payment Attempts
                </h3>
                <div className="divide-y divide-outline-variant rounded-[var(--radius-panel)] border border-outline-variant">
                  {transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-[var(--space-3)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="type-label text-on-surface uppercase">
                            {tx.provider} · {tx.payment_method}
                          </span>
                          <Badge
                            variant={
                              tx.status === 'paid'
                                ? 'success'
                                : tx.status === 'failed'
                                ? 'danger'
                                : 'neutral'
                            }
                            size="sm"
                            autoIcon={false}
                          >
                            {tx.status}
                          </Badge>
                        </div>
                        <p className="type-caption text-on-surface-variant m-0 break-all">
                          Order Ref: {tx.provider_order_id}
                          {tx.provider_payment_id ? ` · Pay ID: ${tx.provider_payment_id}` : ''}
                        </p>
                        {tx.failure_reason && (
                          <p className="type-caption text-error m-0">{tx.failure_reason}</p>
                        )}
                      </div>
                      <div className="text-left min-[600px]:text-right shrink-0">
                        <p className="type-label text-on-surface tabular-nums m-0">
                          {formatCurrencyINR(tx.amount)}
                        </p>
                        <p className="type-caption text-on-surface-variant m-0 tabular-nums">
                          {formatDate(tx.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {refunds.length > 0 && (
              <div className="space-y-[var(--space-2)]">
                <h3 className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                  Refunds
                </h3>
                <div className="divide-y divide-outline-variant rounded-[var(--radius-panel)] border border-outline-variant">
                  {refunds.map((rf) => (
                    <div
                      key={rf.id}
                      className="p-[var(--space-3)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="type-label text-on-surface tabular-nums">
                            {formatCurrencyINR(rf.amount)} Refund
                          </span>
                          <Badge
                            variant={
                              rf.status === 'processed'
                                ? 'success'
                                : rf.status === 'failed'
                                ? 'danger'
                                : 'warning'
                            }
                            size="sm"
                            autoIcon={false}
                          >
                            {rf.status}
                          </Badge>
                        </div>
                        <p className="type-caption text-on-surface-variant m-0">
                          {rf.reason || 'Order cancellation refund'}
                          {rf.provider_refund_id ? ` · Ref: ${rf.provider_refund_id}` : ''}
                        </p>
                        {rf.failure_reason && (
                          <p className="type-caption text-error m-0">{rf.failure_reason}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="type-caption text-on-surface-variant tabular-nums">
                          {formatDate(rf.created_at)}
                        </span>
                        {isAdmin && rf.status === 'failed' && (
                          <Button
                            size="sm"
                            variant="outline"
                            isLoading={retryingRefundId === rf.id}
                            onClick={() => handleRetryRefund(rf.id)}
                          >
                            Retry Refund
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </motion.div>
      )}

      <PaymentGatewayModal
        session={activePaymentSession}
        onClose={() => setActivePaymentSession(null)}
        onSuccess={(updatedOrder) => {
          setActivePaymentSession(null);
          setOrder(updatedOrder);
          setRetryCount((prev) => prev + 1);
        }}
        onFailureOrCancel={(updatedOrder) => {
          setActivePaymentSession(null);
          if (updatedOrder) {
            setOrder(updatedOrder);
          }
          setRetryCount((prev) => prev + 1);
        }}
      />

      <ConfirmDialog
        isOpen={isCancelDialogOpen}
        onClose={() => {
          if (!cancelling) setIsCancelDialogOpen(false);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel This Order?"
        description="Are you sure you want to cancel this order? Unshipped items will be returned to grower inventory, and already-paid items will trigger an automatic gateway refund."
        confirmLabel="Yes, Cancel Order"
        cancelLabel="Keep Order"
        variant="danger"
        isLoading={cancelling}
      />

      <Modal
        isOpen={Boolean(reorderResult)}
        onClose={() => setReorderResult(null)}
        title="Reorder Summary"
        footer={
          <div className="flex items-center justify-end gap-[var(--space-2)] w-full">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setReorderResult(null)}
            >
              Close
            </Button>
            {reorderResult &&
              (reorderResult.added_count > 0 ||
                reorderResult.skipped_items.some((s) => s.reason_code === 'already_in_cart')) && (
              <Button
                type="button"
                variant="primary"
                size="md"
                leftIcon={<AppIcon name="bag" size="sm" />}
                onClick={() => {
                  setReorderResult(null);
                  navigate('/cart');
                }}
              >
                Review Cart &amp; Checkout
              </Button>
            )}
          </div>
        }
      >
        {reorderResult && (
          <div className="space-y-[var(--space-4)]">
            <Alert
              variant={
                reorderResult.status === 'reordered'
                  ? 'success'
                  : reorderResult.status === 'partial_reorder'
                  ? 'warning'
                  : 'danger'
              }
              title={
                reorderResult.status === 'reordered'
                  ? 'Items Added to Your Basket'
                  : reorderResult.status === 'partial_reorder'
                  ? 'Added with Availability or Price Updates'
                  : 'No Items Could Be Reordered'
              }
            >
              {reorderResult.message}
            </Alert>

            {reorderResult.added_items.length > 0 && (
              <div className="space-y-[var(--space-2)]">
                <h4 className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                  Added to Basket ({reorderResult.added_items.length})
                </h4>
                <div className="space-y-2">
                  {reorderResult.added_items.map((item) => (
                    <div
                      key={`added-${item.product_id}`}
                      className="p-[var(--space-3)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="type-label text-on-surface m-0 truncate">
                          {item.product_name}
                        </p>
                        <p className="type-caption text-on-surface-variant m-0 mt-0.5">
                          Added {item.added_quantity} {item.unit || ''} (Cart total:{' '}
                          {item.final_cart_quantity})
                          {item.quantity_adjusted ? ` · Requested ${item.requested_quantity}` : ''}
                        </p>
                        {item.price_changed && item.previous_price && item.current_price && (
                          <p className="type-caption text-warning m-0 mt-0.5">
                            Price updated: {formatCurrencyINR(item.previous_price)} →{' '}
                            {formatCurrencyINR(item.current_price)}
                          </p>
                        )}
                      </div>
                      {item.is_prebooking && (
                        <Badge variant="submitted" size="sm" autoIcon={false}>
                          Pre-book
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {reorderResult.skipped_items.length > 0 && (
              <div className="space-y-[var(--space-2)]">
                <h4 className="type-caption font-medium uppercase tracking-wider text-on-surface-variant m-0">
                  Unavailable / Skipped ({reorderResult.skipped_items.length})
                </h4>
                <div className="space-y-2">
                  {reorderResult.skipped_items.map((item) => (
                    <div
                      key={`skipped-${item.product_id}`}
                      className="p-[var(--space-3)] rounded-[var(--radius-panel)] bg-error-container/25 border border-error/30"
                    >
                      <p className="type-label text-on-surface m-0">
                        {item.product_name} (qty {item.requested_quantity})
                      </p>
                      <p className="type-caption text-error m-0 mt-0.5">
                        {item.reason || 'Currently unavailable.'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </WorkspacePage>
  );
};

export default OrderDetail;
