import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSEO } from '@/hooks';
import { orderService } from '@/features/orders';
import { chatService } from '@/features/chat/services/chatService';
import {
  Alert,
  OrderStatusBadge,
  Button,
  Badge,
  PageHeader,
  ConfirmDialog,
  ErrorState,
  Icon,
  Skeleton,
} from '@/components/ui';
import { motion, useReducedMotion } from 'framer-motion';
import type { Order } from '@/types';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth';
import { MEDIA_BASE_URL } from '@/config/env';
import { cn } from '@/lib/utils/cn';

const STEPS = [
  { key: 'pending', label: 'Order Placed', desc: 'Awaiting farmer acceptance' },
  { key: 'processing', label: 'In Processing', desc: 'Harvesting & packing fresh produce' },
  { key: 'shipped', label: 'Out for Delivery', desc: 'In transit with farm logistics' },
  { key: 'delivered', label: 'Delivered', desc: 'Received fresh & settled' },
] as const;

const OrderDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();
  const isFarmer = user?.user_type === 'farmer';

  useSEO({ title: `Order Details #${id} | Farmket` });

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [updatingItem, setUpdatingItem] = useState<number | null>(null);

  const fetchOrder = useCallback(() => {
    if (!id) return;
    orderService
      .getOrder(Number(id))
      .then(setOrder)
      .catch(() => toast.error('Order not found'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleCancelConfirm = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      const updated = await orderService.cancelOrder(order.id);
      setOrder(updated);
      toast.success('Order cancelled successfully');
      setIsCancelDialogOpen(false);
    } catch {
      toast.error('Cannot cancel this order at its current fulfillment stage');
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
          ? 'Item accepted for processing!'
          : newStatus === 'shipped'
          ? 'Item marked as dispatched!'
          : newStatus === 'delivered'
          ? 'Delivery confirmed!'
          : `Item updated to ${newStatus}`
      );
      fetchOrder();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      toast.error(error.response?.data?.error || 'Failed to update item status');
    } finally {
      setUpdatingItem(null);
    }
  };

  const handleStartChat = async (buyerId?: number) => {
    if (!buyerId) {
      navigate('/messages');
      return;
    }
    try {
      const conv = await chatService.getOrCreateConversation(buyerId);
      navigate(`/messages?conversation=${conv.id}`);
    } catch {
      navigate('/messages');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const fmt = (n: string | number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(typeof n === 'string' ? parseFloat(n) || 0 : n);

  const fmtDate = (s: string) =>
    new Date(s).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const resolveImg = (url?: string | null) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${MEDIA_BASE_URL}${url}`;
  };

  const currentStepIndex = order
    ? STEPS.findIndex((s) => s.key === order.status)
    : -1;

  const backLink = isFarmer ? '/farmer/orders' : '/dashboard/orders';
  const buyer = order?.buyer_details;

  if (loading) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading order details"
        className="w-full min-w-0 space-y-[var(--space-6)] py-[var(--space-4)]"
      >
        <Skeleton rounded="sm" className="h-10 w-56 max-w-full" />
        <Skeleton rounded="card" className="h-44 w-full" />
        <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-6)]">
          <Skeleton rounded="card" className="min-[840px]:col-span-7 h-56 w-full" />
          <Skeleton rounded="card" className="min-[840px]:col-span-5 h-56 w-full" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <ErrorState
        title="Order Not Found"
        description="The requested order does not exist or you do not have permission to view it."
        icon={<Icon name="warning" className="w-12 h-12 text-warning" />}
        action={
          <Button variant="outline" onClick={() => navigate(backLink)}>
            Back to Orders
          </Button>
        }
        className="max-w-md mx-auto my-[var(--space-12)]"
      />
    );
  }

  const hasPrebooking = order.items.some((i) => i.is_prebooking);

  return (
    <div className="w-full min-w-0 space-y-[var(--space-6)] min-[600px]:space-y-[var(--space-8)] pb-[var(--space-16)]">
      {/* 1. Header with PageHeader Primitive */}
      <PageHeader
        backLink={{
          to: backLink,
          label: isFarmer ? 'Back to Received Orders' : 'Back to My Orders',
        }}
        title={order.order_number ?? `Order #${order.id}`}
        description={`Placed on ${fmtDate(order.created_at)} • Harvest fulfillment direct to doorstep.`}
        badge={
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            <OrderStatusBadge status={order.status} />
            {hasPrebooking && (
              <Badge variant="submitted" size="sm" autoIcon={false}>
                Pre-booking
              </Badge>
            )}
          </div>
        }
        actions={
          <div className="flex items-center gap-[var(--space-2)] min-[600px]:gap-[var(--space-3)] flex-wrap">
            <Button
              variant="outline"
              size="md"
              onClick={handlePrint}
              leftIcon={<Icon name="print" size="sm" />}
              className="print:hidden"
            >
              Print Receipt
            </Button>

            {isFarmer && buyer && (
              <Button
                variant="primary"
                size="md"
                onClick={() => handleStartChat(buyer.id)}
                leftIcon={<Icon name="chat" size="sm" />}
                className="print:hidden"
              >
                Chat with Buyer
              </Button>
            )}

            {!isFarmer && ['pending', 'processing'].includes(order.status) && (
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

      {/* 2. Visual Order Fulfillment Stepper */}
      {order.status !== 'cancelled' ? (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)] print:border-none min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] mb-[var(--space-6)]">
            <h2 className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant m-0">
              Fulfillment Pipeline &amp; Milestones
            </h2>
            <Badge variant="brand" size="sm" autoIcon={false}>
              Current Status: <span className="capitalize">{order.status}</span>
            </Badge>
          </div>

          {/* Compact Vertical Stepper (<600px) */}
          <div className="flex flex-col gap-[var(--space-4)] min-[600px]:hidden">
            {STEPS.map((stepItem, idx) => {
              const isCompleted = currentStepIndex >= idx;
              const isCurrent = currentStepIndex === idx;
              return (
                <div key={stepItem.key} className="flex items-start gap-[var(--space-3)]">
                  <div className="flex flex-col items-center shrink-0">
                    <div
                      className={cn(
                        'h-9 w-9 rounded-full flex items-center justify-center [font:var(--type-label)] transition-colors',
                        isCompleted
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-variant text-on-surface-variant border border-outline-variant',
                        isCurrent && 'ring-4 ring-primary/20'
                      )}
                    >
                      {isCompleted ? <Icon name="check" size="sm" /> : idx + 1}
                    </div>
                    {idx < STEPS.length - 1 && (
                      <div
                        className={cn(
                          'w-0.5 h-5 mt-1 rounded-full',
                          currentStepIndex > idx ? 'bg-primary' : 'bg-surface-variant'
                        )}
                      />
                    )}
                  </div>
                  <div className="pt-1 min-w-0">
                    <p
                      className={cn(
                        '[font:var(--type-label)] m-0',
                        isCurrent
                          ? 'text-primary'
                          : isCompleted
                          ? 'text-on-surface'
                          : 'text-on-surface-variant'
                      )}
                    >
                      {stepItem.label}
                    </p>
                    <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 mb-0">
                      {stepItem.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Horizontal Stepper (>=600px) */}
          <div className="hidden min-[600px]:flex items-start justify-between px-[var(--space-2)]">
            {STEPS.map((stepItem, idx) => {
              const isCompleted = currentStepIndex >= idx;
              const isCurrent = currentStepIndex === idx;

              return (
                <React.Fragment key={stepItem.key}>
                  <div className="flex flex-col items-center gap-[var(--space-2)] relative z-10 text-center min-w-0 max-w-[140px]">
                    <div
                      className={cn(
                        'h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full flex items-center justify-center [font:var(--type-label)] transition-colors',
                        isCompleted
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-variant text-on-surface-variant border border-outline-variant',
                        isCurrent && 'ring-4 ring-primary/20'
                      )}
                    >
                      {isCompleted ? <Icon name="check" size="sm" /> : idx + 1}
                    </div>
                    <span
                      className={cn(
                        '[font:var(--type-label)] whitespace-nowrap',
                        isCurrent
                          ? 'text-primary'
                          : isCompleted
                          ? 'text-on-surface'
                          : 'text-on-surface-variant'
                      )}
                    >
                      {stepItem.label}
                    </span>
                    <span className="[font:var(--type-caption)] text-on-surface-variant leading-tight">
                      {stepItem.desc}
                    </span>
                  </div>

                  {idx < STEPS.length - 1 && (
                    <div className="flex-1 h-1 mx-[var(--space-3)] mt-[18px] rounded-full bg-surface-variant overflow-hidden">
                      <motion.div
                        className="h-full bg-primary rounded-full"
                        initial={{ width: '0%' }}
                        animate={{ width: currentStepIndex > idx ? '100%' : '0%' }}
                        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.35 }}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </motion.div>
      ) : (
        <Alert
          variant="danger"
          title="Order Cancelled"
          icon={<Icon name="cancel" size="sm" />}
        >
          This order has been cancelled and will not be fulfilled. Any pre-authorized amounts will be returned.
        </Alert>
      )}

      {/* 3. Grid: Buyer Profile & Delivery Info vs Payment & Settlement */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-6)] items-stretch">
        {/* Left Column: Customer & Delivery Destination Card */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { delay: 0.05, duration: 0.2 }}
          className="min-[840px]:col-span-7 rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)] flex flex-col justify-between gap-[var(--space-5)] min-w-0"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] pb-[var(--space-4)] border-b border-outline-variant mb-[var(--space-5)]">
              <div className="flex items-center gap-[var(--space-2)]">
                <Icon name="person" size="sm" className="text-primary" />
                <h3 className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant m-0">
                  {isFarmer ? 'Buyer Customer Profile' : 'Recipient & Delivery Information'}
                </h3>
              </div>
              {buyer && (
                <Badge
                  variant="success"
                  size="sm"
                  icon={<Icon name="verified_user" className="h-3.5 w-3.5" />}
                >
                  Verified Account
                </Badge>
              )}
            </div>

            {/* Buyer Profile Info */}
            <div className="flex items-start gap-[var(--space-4)] min-w-0">
              <div className="h-12 w-12 rounded-full bg-primary-container border border-outline-variant flex items-center justify-center [font:var(--type-title)] text-on-primary-container overflow-hidden shrink-0">
                {buyer?.profile_picture ? (
                  <img
                    src={resolveImg(buyer.profile_picture) || ''}
                    alt={buyer.full_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (buyer?.full_name || buyer?.username || 'B').charAt(0).toUpperCase()
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-[var(--space-2)] flex-wrap">
                  <h4 className="[font:var(--type-title)] text-on-surface m-0">
                    {buyer?.full_name || buyer?.username || `Customer #${order.buyer}`}
                  </h4>
                  {isFarmer && buyer && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleStartChat(buyer.id)}
                      leftIcon={<Icon name="chat" className="w-3.5 h-3.5" />}
                      className="min-h-8 h-8 px-[var(--space-3)] print:hidden"
                    >
                      Direct Chat
                    </Button>
                  )}
                </div>

                {buyer?.company_name && (
                  <p className="[font:var(--type-caption)] text-on-surface-variant flex items-center gap-1.5 mt-1 mb-0">
                    <Icon name="apartment" className="w-3.5 h-3.5 shrink-0" />
                    <span>{buyer.company_name}</span>
                  </p>
                )}
                <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 mb-0">
                  @{buyer?.username || 'buyer'}
                </p>

                {/* Contact Links */}
                <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-2)] mt-[var(--space-4)] pt-[var(--space-3)] border-t border-outline-variant">
                  {buyer?.email && (
                    <a
                      href={`mailto:${buyer.email}`}
                      className="inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] min-[600px]:min-h-8 [font:var(--type-caption)] text-on-surface-variant hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
                    >
                      <Icon name="mail" className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{buyer.email}</span>
                    </a>
                  )}
                  {buyer?.phone_number && (
                    <a
                      href={`tel:${buyer.phone_number}`}
                      className="inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] min-[600px]:min-h-8 [font:var(--type-caption)] text-on-surface-variant hover:text-primary transition-colors truncate focus-ring rounded-[var(--radius-xs)]"
                    >
                      <Icon name="call" className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{buyer.phone_number}</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Delivery Destination Address */}
            <div className="mt-[var(--space-5)] pt-[var(--space-4)] border-t border-outline-variant">
              <div className="flex items-start gap-[var(--space-3)]">
                <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant flex items-center justify-center text-primary shrink-0">
                  <Icon name="location_on" size="sm" />
                </div>
                <div className="min-w-0">
                  <p className="[font:var(--type-label)] text-on-surface m-0">
                    Delivery Destination Address
                  </p>
                  <p className="[font:var(--type-body)] text-on-surface-variant mt-0.5 mb-0">
                    {order.delivery_address || 'Standard Registered Address'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {order.notes && (
            <div className="p-[var(--space-4)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant [font:var(--type-caption)]">
              <div className="flex items-center gap-1.5 font-medium text-on-surface mb-[var(--space-1)]">
                <Icon name="assignment" className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>Buyer Notes &amp; Instructions:</span>
              </div>
              <p className="text-on-surface-variant m-0">{order.notes}</p>
            </div>
          )}
        </motion.div>

        {/* Right Column: Payment, Summary & Earnings */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { delay: 0.1, duration: 0.2 }}
          className="min-[840px]:col-span-5 rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)] flex flex-col justify-between gap-[var(--space-5)] min-w-0"
        >
          <div>
            <div className="flex items-center gap-[var(--space-2)] pb-[var(--space-4)] border-b border-outline-variant mb-[var(--space-5)]">
              <Icon name="credit_card" size="sm" className="text-primary" />
              <h3 className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant m-0">
                Payment &amp; Financial Settlement
              </h3>
            </div>

            <div className="space-y-[var(--space-4)]">
              {/* Payment Mode Box */}
              <div className="flex items-center justify-between gap-[var(--space-3)] p-[var(--space-4)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant">
                <div className="flex items-center gap-[var(--space-3)] min-w-0">
                  <div className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-[var(--radius-sm)] bg-surface border border-outline-variant flex items-center justify-center text-primary shrink-0">
                    <Icon
                      name={
                        order.payment_method?.toLowerCase() === 'cod'
                          ? 'payments'
                          : order.payment_method?.toLowerCase() === 'upi'
                          ? 'smartphone'
                          : 'credit_card'
                      }
                      size="sm"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant m-0">
                      Payment Mode
                    </p>
                    <p className="[font:var(--type-label)] text-on-surface uppercase m-0 truncate">
                      {order.payment_method?.toLowerCase() === 'cod'
                        ? 'Cash on Delivery'
                        : order.payment_method?.toUpperCase() || 'COD'}
                    </p>
                  </div>
                </div>
                <Badge
                  variant={order.status === 'delivered' ? 'success' : 'brand'}
                  size="sm"
                  autoIcon={false}
                >
                  {order.status === 'delivered' ? 'Settled' : 'Confirmed'}
                </Badge>
              </div>

              {/* Financial Calculation */}
              <div className="space-y-[var(--space-2)] pt-[var(--space-1)] [font:var(--type-caption)]">
                <div className="flex justify-between gap-[var(--space-2)] text-on-surface-variant">
                  <span>Harvest Items Subtotal</span>
                  <span className="font-medium text-on-surface tabular-nums">
                    {fmt(order.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-[var(--space-2)] text-on-surface-variant">
                  <span>Direct Farm Logistics</span>
                  <span className="text-success font-medium">FREE (Zero Surcharge)</span>
                </div>
                <div className="flex justify-between gap-[var(--space-2)] text-on-surface-variant">
                  <span>Farmket Platform Quality Assurance</span>
                  <span className="text-primary font-medium">Complimentary</span>
                </div>
                <div className="border-t border-outline-variant pt-[var(--space-3)] flex justify-between items-baseline gap-[var(--space-2)]">
                  <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
                    {isFarmer ? 'Total Farmer Earnings' : 'Total Amount Paid'}
                  </span>
                  <span className="[font:var(--type-display)] text-primary tabular-nums">
                    {fmt(order.total_amount)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-[var(--space-4)] rounded-[var(--radius-panel)] bg-primary-container text-on-primary-container border border-outline-variant [font:var(--type-caption)]">
            <span className="font-medium">Fulfillment Guarantee: </span>
            {isFarmer
              ? 'Payouts are verified and automatically credited upon final harvest delivery confirmation.'
              : 'Direct from farm protection guarantees peak nutritional freshness and quality inspection.'}
          </div>
        </motion.div>
      </div>

      {/* 4. Ordered Harvest Items Breakdown */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { delay: 0.15, duration: 0.2 }}
        className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)] min-w-0"
      >
        <div className="flex items-center justify-between mb-[var(--space-4)] pb-[var(--space-4)] border-b border-outline-variant">
          <div>
            <h2 className="[font:var(--type-title)] text-on-surface m-0">
              {isFarmer ? 'Harvested Items to Fulfill' : 'Purchased Farm Items'}
            </h2>
            <p className="[font:var(--type-caption)] text-on-surface-variant mt-0.5 mb-0">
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

            return (
              <div
                key={item.id}
                className="py-[var(--space-5)] first:pt-[var(--space-2)] last:pb-[var(--space-2)] flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]"
              >
                {/* Item Details */}
                <div className="flex items-start gap-[var(--space-4)] min-w-0">
                  <div className="h-16 w-16 min-[600px]:h-20 min-[600px]:w-20 rounded-[var(--radius-media)] bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center shrink-0">
                    {productImg ? (
                      <img
                        src={resolveImg(productImg) || ''}
                        alt={item.product_name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <Icon name="inventory_2" className="text-on-surface-variant" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-[var(--space-1)]">
                    <div className="flex items-center gap-[var(--space-2)] flex-wrap">
                      <h4 className="[font:var(--type-subtitle)] text-on-surface m-0">
                        {item.product_name || `Product #${item.product}`}
                      </h4>
                      {isPrebooking && (
                        <Badge variant="submitted" size="sm" autoIcon={false}>
                          Pre-booking
                        </Badge>
                      )}
                      {item.product_details?.is_organic && (
                        <Badge
                          variant="success"
                          size="sm"
                          icon={<Icon name="eco" className="w-3.5 h-3.5" />}
                        >
                          Organic Certified
                        </Badge>
                      )}
                    </div>

                    <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
                      Quantity:{' '}
                      <strong className="font-medium text-on-surface">{item.quantity}</strong>{' '}
                      {item.product_details?.unit || 'units'} ×{' '}
                      {fmt(item.price_at_purchase || item.price)}
                    </p>

                    {/* Prebooking extra details if present */}
                    {isPrebooking && growth && (
                      <div className="mt-[var(--space-2)] p-[var(--space-3)] rounded-[var(--radius-input)] bg-surface-container border border-outline-variant [font:var(--type-caption)] text-on-surface-variant flex items-center gap-[var(--space-4)] flex-wrap">
                        <span>
                          Current Growth Stage:{' '}
                          <strong className="capitalize font-medium text-primary">
                            {growth.current_stage || 'Growing'}
                          </strong>
                        </span>
                        {growth.expected_harvest_date && (
                          <span className="flex items-center gap-1.5">
                            <Icon name="calendar_month" className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Expected Harvest:{' '}
                              <strong className="font-medium text-on-surface">
                                {growth.expected_harvest_date}
                              </strong>
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Subtotal and Status Transition Actions */}
                <div className="flex flex-row min-[600px]:flex-col items-center min-[600px]:items-end justify-between min-[600px]:justify-center gap-[var(--space-3)] shrink-0 border-t min-[600px]:border-t-0 border-outline-variant pt-[var(--space-3)] min-[600px]:pt-0">
                  <div className="text-left min-[600px]:text-right">
                    <p className="[font:var(--type-caption)] text-on-surface-variant uppercase tracking-wider font-medium m-0">
                      Subtotal
                    </p>
                    <p className="[font:var(--type-title)] text-on-surface tabular-nums m-0">
                      {fmt(
                        item.subtotal ||
                          item.quantity * parseFloat(item.price_at_purchase || item.price || '0')
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-[var(--space-2)] flex-wrap print:hidden">
                    <span className="inline-flex items-center gap-1 min-h-7 px-[var(--space-3)] rounded-[var(--radius-chip)] bg-surface-container border border-outline-variant [font:var(--type-caption)] capitalize text-on-surface-variant">
                      Status:{' '}
                      <strong className="font-medium text-on-surface">{item.status}</strong>
                    </span>

                    {/* Farmer Action Buttons */}
                    {isFarmer && item.status === 'pending' && (
                      <Button
                        size="sm"
                        variant="primary"
                        isLoading={isUpdating}
                        onClick={() => handleItemTransition(item.id, 'processing')}
                        leftIcon={<Icon name="check" size="sm" />}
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
                        leftIcon={<Icon name="local_shipping" size="sm" />}
                      >
                        Mark as Shipped
                      </Button>
                    )}

                    {/* Buyer Confirmation Action */}
                    {!isFarmer && item.status === 'shipped' && (
                      <Button
                        size="sm"
                        variant="primary"
                        isLoading={isUpdating}
                        onClick={() => handleItemTransition(item.id, 'delivered')}
                        leftIcon={<Icon name="check_circle" size="sm" />}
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
      </motion.div>

      {/* 5. Order Status History & Activity Log */}
      {order.items.some((it) => it.status_history && it.status_history.length > 0) && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { delay: 0.2, duration: 0.2 }}
          className="rounded-[var(--radius-card)] bg-surface border border-outline-variant p-[var(--space-5)] min-[600px]:p-[var(--space-6)] print:hidden min-w-0"
        >
          <div className="flex items-center gap-[var(--space-2)] pb-[var(--space-4)] border-b border-outline-variant mb-[var(--space-4)]">
            <Icon name="schedule" size="sm" className="text-primary" />
            <h3 className="[font:var(--type-caption)] font-medium uppercase tracking-wider text-on-surface-variant m-0">
              Fulfillment Journey &amp; Audit History
            </h3>
          </div>

          <div className="space-y-[var(--space-2)]">
            {order.items.flatMap((it) =>
              (it.status_history || []).map((h) => (
                <div
                  key={h.id}
                  className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-2)] [font:var(--type-caption)] p-[var(--space-3)] rounded-[var(--radius-panel)] bg-surface-container border border-outline-variant"
                >
                  <div className="flex items-start min-[600px]:items-center gap-[var(--space-2)] min-w-0">
                    <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5 min-[600px]:mt-0" />
                    <span className="text-on-surface-variant">
                      Item <strong className="font-medium text-on-surface">{it.product_name}</strong>{' '}
                      updated from{' '}
                      <span className="capitalize font-medium text-warning">
                        {h.previous_status}
                      </span>{' '}
                      to{' '}
                      <span className="capitalize font-medium text-success">{h.new_status}</span>
                      {h.updated_by_name && <span> by {h.updated_by_name}</span>}
                    </span>
                  </div>
                  <span className="text-on-surface-variant font-medium shrink-0 tabular-nums">
                    {fmtDate(h.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        </motion.div>
      )}

      {/* 6. Cancel Order Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isCancelDialogOpen}
        onClose={() => setIsCancelDialogOpen(false)}
        onConfirm={handleCancelConfirm}
        title="Cancel This Order?"
        description="Are you sure you want to cancel this order? Once cancelled, the items will be returned to grower inventory and pre-bookings will be voided."
        confirmLabel="Yes, Cancel Order"
        cancelLabel="Keep Order"
        variant="danger"
        isLoading={cancelling}
      />
    </div>
  );
};

export default OrderDetail;
