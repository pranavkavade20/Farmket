import type { BadgeVariant, StatusBadgeType } from '@/components/ui/Badge';
import {
  getActiveLocale,
  translateActive,
  type SupportedLocale,
  type TranslateFn,
} from '@/i18n/I18nContext';
import type { Order, OrderStatus, PaymentStatus } from '@/types';
import type { CropReservation } from '@/types/crops';
import { formatCurrencyINR, formatDate, parseNumericValue } from '../../../lib/utils/format.ts';

export type OrderFilterTab =
  | 'all'
  | 'pending'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export const ORDER_FILTER_TABS: readonly OrderFilterTab[] = [
  'all',
  'pending',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export type ReservationStatusFilter = 'ALL' | 'PENDING' | 'CONFIRMED' | 'CANCELLED';

export const RESERVATION_FILTER_TABS: readonly {
  key: ReservationStatusFilter;
  label: string;
}[] = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export const ORDER_STEPS = [
  { key: 'pending', label: 'Order Placed', desc: 'Awaiting farmer acceptance' },
  { key: 'processing', label: 'In Processing', desc: 'Harvesting & packing fresh produce' },
  { key: 'shipped', label: 'Out for Delivery', desc: 'In transit with farm logistics' },
  { key: 'delivered', label: 'Delivered', desc: 'Received fresh & settled' },
] as const;

export function getOrderSteps(t: TranslateFn = translateActive) {
  return [
    {
      key: 'pending' as const,
      label: t('orders.step.pendingLabel', 'Order Placed'),
      desc: t('orders.step.pendingDesc', 'Awaiting farmer acceptance'),
    },
    {
      key: 'processing' as const,
      label: t('orders.step.processingLabel', 'In Processing'),
      desc: t('orders.step.processingDesc', 'Harvesting & packing fresh produce'),
    },
    {
      key: 'shipped' as const,
      label: t('orders.step.shippedLabel', 'Out for Delivery'),
      desc: t('orders.step.shippedDesc', 'In transit with farm logistics'),
    },
    {
      key: 'delivered' as const,
      label: t('orders.step.deliveredLabel', 'Delivered'),
      desc: t('orders.step.deliveredDesc', 'Received fresh & settled'),
    },
  ];
}

export interface OrderStatsSummary {
  total: number;
  pending: number;
  processing: number;
  deliveredRevenue: number;
}

export interface ReservationStatsSummary {
  total: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  totalQuantity: number;
  uniqueContacts: number;
}

export function getOrderDisplayNumber(order: Pick<Order, 'id' | 'order_number'>): string {
  return order.order_number || `ORD-${String(order.id).padStart(4, '0')}`;
}

export function getOrderStepIndex(status: OrderStatus | string): number {
  return ORDER_STEPS.findIndex((step) => step.key === status);
}

export function getPaymentMethodLabel(
  paymentMethod?: string | null,
  t: TranslateFn = translateActive
): string {
  const normalized = (paymentMethod || 'cod').toLowerCase();
  if (normalized === 'cod') return t('payments.methodCod', 'Cash on Delivery (COD)');
  if (normalized === 'upi') return t('payments.methodUpiFull', 'UPI Payment');
  if (normalized === 'online') return t('payments.methodOnline', 'Online Payment');
  return normalized.toUpperCase();
}

export function getPaymentStatusMeta(
  paymentStatus?: PaymentStatus | string | null,
  paymentMethod?: string | null,
  t: TranslateFn = translateActive
): { label: string; variant: BadgeVariant; description: string } {
  const normalized = (paymentStatus || '').toLowerCase();
  const method = (paymentMethod || 'cod').toLowerCase();

  switch (normalized) {
    case 'paid':
      return {
        label: t('payments.meta.paidLabel', 'Paid'),
        variant: 'success',
        description:
          method === 'cod'
            ? t(
                'payments.meta.paidCodDesc',
                'Cash collected upon delivery confirmation and invoice issued.'
              )
            : t(
                'payments.meta.paidOnlineDesc',
                'Verified payment received and invoice issued.'
              ),
      };
    case 'pending_payment':
      return {
        label: t('payments.meta.pendingPaymentLabel', 'Awaiting Payment'),
        variant: 'warning',
        description: t(
          'payments.meta.pendingPaymentDesc',
          'Complete digital payment to authorize grower fulfillment.'
        ),
      };
    case 'failed':
      return {
        label: t('payments.meta.failedLabel', 'Payment Failed'),
        variant: 'danger',
        description: t(
          'payments.meta.failedDesc',
          'Payment attempt did not succeed. Retry payment to continue.'
        ),
      };
    case 'cod_pending':
      return {
        label: t('payments.meta.codPendingLabel', 'COD Pending Collection'),
        variant: 'info',
        description: t(
          'payments.meta.codPendingDesc',
          'Cash collected upon delivery. Final paid status and PDF invoice require Farmer/Admin collection confirmation.'
        ),
      };
    case 'partially_refunded':
      return {
        label: t('payments.meta.partiallyRefundedLabel', 'Partially Refunded'),
        variant: 'info',
        description: t(
          'payments.meta.partiallyRefundedDesc',
          'Cancelled line-item total has been refunded to your payment source.'
        ),
      };
    case 'refunded':
      return {
        label: t('payments.meta.refundedLabel', 'Refunded'),
        variant: 'neutral',
        description: t(
          'payments.meta.refundedDesc',
          'Full order payment refunded to your payment source.'
        ),
      };
    case 'legacy_unverified':
      return {
        label: t('payments.meta.legacyLabel', 'Legacy Order'),
        variant: 'outline',
        description: t(
          'payments.meta.legacyDesc',
          'Historical order placed prior to gateway verification.'
        ),
      };
    case 'cancelled':
      return {
        label: t('payments.meta.cancelledLabel', 'Cancelled'),
        variant: 'failed',
        description: t(
          'payments.meta.cancelledDesc',
          'Order cancelled prior to payment collection.'
        ),
      };
    default:
      return {
        label:
          method === 'cod'
            ? t('payments.codPending', 'COD Pending')
            : t('payments.unpaid', 'Unpaid'),
        variant: 'warning',
        description: t('payments.meta.unpaidFallbackDesc', 'Payment verification pending.'),
      };
  }
}

export function isFarmerAcceptBlocked(
  order: Pick<Order, 'payment_method' | 'payment_status'>
): boolean {
  const method = (order.payment_method || 'cod').toLowerCase();
  if (method !== 'online' && method !== 'upi') {
    return false;
  }
  const status = (order.payment_status || 'unpaid').toLowerCase();
  return !['paid', 'legacy_unverified', 'partially_refunded'].includes(status);
}

export function formatRelativeHoursOrDays(
  isoDate: string,
  referenceNowMs = Date.now(),
  t: TranslateFn = translateActive,
  locale: SupportedLocale = getActiveLocale()
): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '—';
  const diffHours = Math.floor(Math.max(0, referenceNowMs - ts) / (1000 * 60 * 60));
  if (diffHours < 1) return t('orders.justNow', 'Just now');
  if (diffHours < 24) return t('orders.hoursAgo', { count: diffHours }, `${diffHours}h ago`);
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return t('orders.daysAgo', { count: diffDays }, `${diffDays}d ago`);
  return formatDate(isoDate, undefined, locale);
}

export function computeOrderStats(orders: Order[]): OrderStatsSummary {
  let pending = 0;
  let processing = 0;
  let deliveredRevenue = 0;

  for (const order of orders) {
    if (order.status === 'pending') {
      pending += 1;
    } else if (order.status === 'processing' || order.status === 'shipped') {
      processing += 1;
    } else if (order.status === 'delivered') {
      deliveredRevenue += parseNumericValue(order.total_amount);
    }
  }

  return {
    total: orders.length,
    pending,
    processing,
    deliveredRevenue,
  };
}

export function countOrdersByTab(orders: Order[]): Record<OrderFilterTab, number> {
  const counts: Record<OrderFilterTab, number> = {
    all: orders.length,
    pending: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };

  for (const order of orders) {
    if (order.status in counts) {
      counts[order.status as Exclude<OrderFilterTab, 'all'>] += 1;
    }
  }
  return counts;
}

export function filterOrders(
  orders: Order[],
  tab: OrderFilterTab,
  searchQuery: string
): Order[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return orders.filter((order) => {
    if (tab !== 'all' && order.status !== tab) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }

    const matchesNumber = getOrderDisplayNumber(order).toLowerCase().includes(normalizedQuery);
    const matchesBuyer = (
      order.buyer_details?.full_name ||
      order.buyer_details?.username ||
      ''
    )
      .toLowerCase()
      .includes(normalizedQuery);
    const matchesAddress = (order.delivery_address || '').toLowerCase().includes(normalizedQuery);
    const matchesProduct = order.items.some((item) =>
      (item.product_name || '').toLowerCase().includes(normalizedQuery)
    );

    return matchesNumber || matchesBuyer || matchesAddress || matchesProduct;
  });
}

export function getPrimaryFarmerUserId(order: Order): number | null {
  for (const item of order.items) {
    if (typeof item.farmer === 'number' && item.farmer > 0) {
      return item.farmer;
    }
  }
  return null;
}

export function computeReservationStats(
  reservations: CropReservation[],
  isFarmer: boolean
): ReservationStatsSummary {
  let pending = 0;
  let confirmed = 0;
  let cancelled = 0;
  let totalQuantity = 0;
  const contacts = new Set<number>();

  for (const res of reservations) {
    if (res.reservation_status === 'PENDING') pending += 1;
    else if (res.reservation_status === 'CONFIRMED') confirmed += 1;
    else if (res.reservation_status === 'CANCELLED') cancelled += 1;

    if (res.reservation_status !== 'CANCELLED') {
      totalQuantity += parseNumericValue(res.quantity_reserved);
    }

    const contactId = isFarmer ? res.buyer : res.farmer_id || res.crop_growth;
    if (contactId) {
      contacts.add(contactId);
    }
  }

  return {
    total: reservations.length,
    pending,
    confirmed,
    cancelled,
    totalQuantity: Math.round(totalQuantity * 10) / 10,
    uniqueContacts: contacts.size,
  };
}

export function filterReservations(
  reservations: CropReservation[],
  statusFilter: ReservationStatusFilter,
  searchQuery: string
): CropReservation[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return reservations.filter((item) => {
    if (statusFilter !== 'ALL' && item.reservation_status !== statusFilter) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const matchesCrop = (item.crop_name || '').toLowerCase().includes(normalizedQuery);
    const matchesBuyer = (item.buyer_name || '').toLowerCase().includes(normalizedQuery);
    const matchesFarmer = (item.farmer_name || '').toLowerCase().includes(normalizedQuery);
    return matchesCrop || matchesBuyer || matchesFarmer;
  });
}

export function getReservationStatusPresentation(
  status: CropReservation['reservation_status'],
  t: TranslateFn = translateActive
): { badgeStatus: StatusBadgeType; label: string } {
  switch (status) {
    case 'CONFIRMED':
      return { badgeStatus: 'success', label: t('reservations.confirmed', 'Confirmed') };
    case 'CANCELLED':
      return { badgeStatus: 'failed', label: t('reservations.cancelled', 'Cancelled') };
    case 'PENDING':
      return { badgeStatus: 'pending', label: t('reservations.pendingApproval', 'Pending Approval') };
    case 'COMPLETED':
      return { badgeStatus: 'success', label: t('reservations.completed', 'Completed') };
    default:
      return { badgeStatus: 'expired', label: status };
  }
}

export function getOrderStatusToneVariant(tab: OrderFilterTab): BadgeVariant {
  switch (tab) {
    case 'pending':
      return 'pending';
    case 'processing':
    case 'shipped':
      return 'in-progress';
    case 'delivered':
      return 'success';
    case 'cancelled':
      return 'failed';
    default:
      return 'brand';
  }
}

export function estimateReservationTotalFormatted(
  priceStr?: string,
  qtyStr?: string,
  locale: SupportedLocale = getActiveLocale()
): string | null {
  if (!priceStr) return null;
  const price = parseNumericValue(priceStr);
  if (price <= 0) return null;
  const rawQty = parseNumericValue(qtyStr);
  const qty = rawQty > 0 ? rawQty : 1;
  return formatCurrencyINR(price * qty, { locale });
}
