import { apiClient } from './client';
import { Product } from './products';
import { resolveMediaUrl } from './config';
import type { TranslateFn } from '../i18n/I18nContext';

export interface CartItem {
  id: number;
  cart?: number;
  product: number;
  product_details: Product;
  quantity: number;
  subtotal: string | number;
  added_at?: string;
  is_prebooking?: boolean;
  crop_growth?: number | null;
}

export interface Cart {
  id: number;
  buyer?: number;
  created_at?: string;
  items: CartItem[];
  total_price: string | number;
}

export interface OrderStatusHistoryEntry {
  id: number;
  previous_status: string | null;
  new_status: string;
  changed_by?: number;
  changed_by_name?: string;
  notes?: string;
  timestamp: string;
}

export interface OrderBuyerDetails {
  id: number;
  username?: string;
  full_name?: string;
  email?: string;
  phone_number?: string;
  profile_picture?: string | null;
  address?: string;
  company_name?: string;
}

export interface OrderItemShipmentEvent {
  id: number;
  event_type: 'status_changed' | 'dispatch_info_updated' | 'in_transit_note' | 'delivered_confirmed' | 'cancelled' | string;
  status_snapshot: string;
  courier_name: string;
  tracking_number: string;
  tracking_url: string;
  note: string;
  updated_by?: number | null;
  updated_by_name?: string;
  created_at: string;
}

export interface DeliverySlotSummary {
  slot_id: number | null;
  slot_date: string;
  window_code: 'morning' | 'afternoon' | 'evening' | 'custom' | string;
  label: string;
  start_time: string;
  end_time: string;
  timezone: string;
  released: boolean;
}

export interface ShipmentUpdatePayload {
  courier_name?: string;
  tracking_number?: string;
  tracking_url?: string;
  shipment_notes?: string;
  estimated_delivery_at?: string | null;
}

export interface OrderItem {
  id: number;
  order?: number;
  product: number;
  product_name: string;
  product_details?: Product;
  farmer?: number;
  quantity: number;
  price?: string | number;
  price_at_purchase?: string | number;
  status: string;
  subtotal: string | number;
  is_prebooking?: boolean;
  crop_growth?: number | null;
  cod_collected?: boolean;
  cod_collected_at?: string | null;
  cod_collected_by?: number | null;
  courier_name?: string;
  tracking_number?: string;
  tracking_url?: string;
  shipment_notes?: string;
  estimated_delivery_at?: string | null;
  dispatched_at?: string | null;
  delivered_at?: string | null;
  status_history?: OrderStatusHistoryEntry[];
  shipment_events?: OrderItemShipmentEvent[];
}

export interface PaymentTransaction {
  id: number;
  order: number;
  provider: string;
  payment_method: string;
  provider_order_id: string;
  provider_payment_id?: string | null;
  amount: string;
  currency: string;
  status: string;
  failure_reason?: string;
  created_at: string;
  updated_at: string;
}

export interface RefundRecord {
  id: number;
  order: number;
  order_item?: number | null;
  provider_refund_id?: string | null;
  amount: string;
  reason?: string;
  status: string;
  failure_reason?: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentSession {
  provider: string;
  transaction_id: number;
  order_id: number;
  order_number: string;
  provider_order_id: string;
  amount: string;
  amount_paise: number;
  currency: string;
  key_id: string;
  sandbox_mode: boolean;
  hosted_checkout_url: string;
  hosted_checkout_token: string;
}

export interface Order {
  id: number;
  order_number?: string;
  buyer?: number;
  buyer_details?: OrderBuyerDetails;
  status: string;
  total_price?: string;
  total_amount?: string | number;
  delivery_address?: string;
  shipping_address?: string;
  delivery_slot?: number | null;
  delivery_slot_summary?: DeliverySlotSummary | null;
  delivery_slot_released?: boolean;
  payment_method?: string;
  payment_status?: string;
  paid_at?: string | null;
  cod_collected_at?: string | null;
  cod_collected_by?: number | null;
  refunded_amount?: string;
  invoice_number?: string | null;
  transactions?: PaymentTransaction[];
  refunds?: RefundRecord[];
  payment_session?: PaymentSession | null;
  notes?: string;
  created_at: string;
  updated_at?: string;
  items?: OrderItem[];
}

export interface PlaceOrderPayload {
  delivery_address: string;
  payment_method?: 'cod' | 'upi' | 'online';
  notes?: string;
  delivery_slot_id?: number | null;
}

export interface ReorderItemFeedback {
  product_id: number;
  slug?: string;
  product_name: string;
  unit?: string;
  requested_quantity: number;
  added_quantity?: number;
  final_cart_quantity?: number;
  previous_price?: string;
  current_price?: string;
  price_changed?: boolean;
  quantity_adjusted?: boolean;
  is_prebooking?: boolean;
  reason_code?: string;
  reason?: string;
}

export interface ReorderResult {
  status: 'reordered' | 'partial_reorder' | 'unavailable';
  message: string;
  order_id: number;
  order_number: string;
  added_count: number;
  skipped_count: number;
  added_items: ReorderItemFeedback[];
  adjusted_items: ReorderItemFeedback[];
  skipped_items: ReorderItemFeedback[];
  cart: Cart;
}

export const fetchCart = async (): Promise<Cart> => {
  const response = await apiClient.get<Cart | Cart[]>('orders/carts/');
  const cartData = Array.isArray(response.data) ? response.data[0] : response.data;

  if (cartData?.items) {
    cartData.items = cartData.items.map((item) => {
      if (item.product_details?.images) {
        item.product_details.images = item.product_details.images.map((img) => ({
          ...img,
          image: resolveMediaUrl(img.image) || img.image,
        }));
      }
      return item;
    });
  }
  return cartData;
};

export const addToCart = async (
  productId: number,
  quantity = 1,
  isPrebooking = false
): Promise<CartItem> => {
  const response = await apiClient.post<CartItem>('orders/carts/add-item/', {
    product_id: productId,
    quantity,
    is_prebooking: isPrebooking,
  });
  return response.data;
};

export const updateCartItem = async (itemId: number, quantity: number): Promise<CartItem> => {
  const response = await apiClient.patch<CartItem>(`orders/cart-items/${itemId}/`, {
    quantity,
  });
  return response.data;
};

export const removeCartItem = async (itemId: number): Promise<void> => {
  await apiClient.delete(`orders/cart-items/${itemId}/`);
};

export const createOrder = async (payload: PlaceOrderPayload | string): Promise<Order> => {
  const body =
    typeof payload === 'string'
      ? { delivery_address: payload }
      : payload;
  const response = await apiClient.post<Order>('orders/orders/', body);
  return response.data;
};

export const fetchOrders = async (): Promise<Order[]> => {
  const allOrders: Order[] = [];
  let nextPath: string | null = 'orders/orders/?page_size=100';
  let pageCount = 0;

  while (nextPath && pageCount < 10) {
    pageCount += 1;
    const response: { data: { results: Order[]; next?: string | null } | Order[] } =
      await apiClient.get<{ results: Order[]; next?: string | null } | Order[]>(nextPath);
    const payload = response.data;
    if (Array.isArray(payload)) {
      return payload;
    }
    const pageResults = payload.results || [];
    allOrders.push(...pageResults);

    const rawNext: string | null | undefined = payload.next;
    if (!rawNext || pageResults.length === 0) {
      nextPath = null;
    } else if (rawNext.startsWith('http')) {
      const parsed = new URL(rawNext);
      nextPath = (parsed.pathname + parsed.search).replace(/^\/?api\//, '');
    } else {
      nextPath = rawNext.replace(/^\/?api\//, '');
    }
  }

  return allOrders;
};

export const fetchOrderDetail = async (id: number): Promise<Order> => {
  const response = await apiClient.get<Order>(`orders/orders/${id}/`);
  return response.data;
};

export const cancelOrder = async (id: number): Promise<Order> => {
  const response = await apiClient.patch<Order>(`orders/orders/${id}/cancel/`);
  return response.data;
};

export const updateOrderItemStatus = async (
  itemId: number,
  status: 'processing' | 'shipped' | 'delivered' | 'cancelled',
  shipmentData?: ShipmentUpdatePayload
): Promise<OrderItem> => {
  const response = await apiClient.post<OrderItem>(`orders/order-items/${itemId}/transition_status/`, {
    status,
    ...(shipmentData || {}),
  });
  return response.data;
};

export const updateOrderItemShipment = async (
  itemId: number,
  shipmentData: ShipmentUpdatePayload
): Promise<OrderItem> => {
  const response = await apiClient.patch<OrderItem>(`orders/order-items/${itemId}/shipment/`, shipmentData);
  return response.data;
};

export const retryOrderPayment = async (orderId: number): Promise<Order> => {
  const response = await apiClient.post<Order>(`orders/orders/${orderId}/retry-payment/`);
  return response.data;
};

export const confirmCodPayment = async (orderId: number, itemIds?: number[]): Promise<Order> => {
  const response = await apiClient.post<Order>(
    `orders/orders/${orderId}/confirm-cod-payment/`,
    itemIds ? { item_ids: itemIds } : {}
  );
  return response.data;
};

export const reorderOrder = async (orderId: number): Promise<ReorderResult> => {
  const response = await apiClient.post<ReorderResult>(`orders/orders/${orderId}/reorder/`);
  return response.data;
};

export const getInvoiceDownloadLink = async (
  orderId: number
): Promise<{ invoice_number: string; download_url: string; expires_in: number }> => {
  const response = await apiClient.post<{
    invoice_number: string;
    download_url: string;
    expires_in: number;
  }>(`orders/orders/${orderId}/invoice/download-link/`);
  return response.data;
};

export const getPaymentStatusMeta = (
  paymentStatus?: string | null,
  paymentMethod?: string | null,
  t?: TranslateFn
): {
  label: string;
  badgeVariant: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  description: string;
} => {
  const tr = (key: string, fallback: string) => (t ? t(key, fallback) : fallback);
  const st = (paymentStatus || '').toLowerCase();
  const method = (paymentMethod || 'cod').toLowerCase();
  switch (st) {
    case 'paid':
      return {
        label: tr('payments.meta.paidLabel', 'Paid'),
        badgeVariant: 'success',
        description:
          method === 'cod'
            ? tr('payments.meta.paidCodMobileDesc', 'Collected on delivery and invoice issued.')
            : tr('payments.meta.paidOnlineDesc', 'Verified payment received and invoice issued.'),
      };
    case 'pending_payment':
      return {
        label: tr('payments.meta.pendingPaymentLabel', 'Awaiting Payment'),
        badgeVariant: 'warning',
        description: tr(
          'payments.meta.pendingPaymentMobileDesc',
          'Complete digital payment so the farmer can accept this order.'
        ),
      };
    case 'failed':
      return {
        label: tr('payments.meta.failedLabel', 'Payment Failed'),
        badgeVariant: 'danger',
        description: tr(
          'payments.meta.failedMobileDesc',
          'Payment attempt failed. Retry payment to confirm order.'
        ),
      };
    case 'cod_pending':
      return {
        label: tr('payments.meta.codPendingLabel', 'COD Pending Collection'),
        badgeVariant: 'info',
        description: tr(
          'payments.meta.codPendingMobileDesc',
          'Cash collected upon delivery. Final paid status and PDF invoice issue once cash collection is confirmed by the farmer.'
        ),
      };
    case 'partially_refunded':
      return {
        label: tr('payments.meta.partiallyRefundedLabel', 'Partially Refunded'),
        badgeVariant: 'info',
        description: tr(
          'payments.meta.partiallyRefundedMobileDesc',
          'Cancelled line-item total has been refunded.'
        ),
      };
    case 'refunded':
      return {
        label: tr('payments.meta.refundedLabel', 'Refunded'),
        badgeVariant: 'neutral',
        description: tr('payments.meta.refundedMobileDesc', 'Order amount refunded.'),
      };
    case 'legacy_unverified':
      return {
        label: tr('payments.meta.legacyLabel', 'Legacy Order'),
        badgeVariant: 'neutral',
        description: tr(
          'payments.meta.legacyMobileDesc',
          'Historical order prior to automated payment verification.'
        ),
      };
    case 'cancelled':
      return {
        label: tr('payments.meta.cancelledLabel', 'Cancelled'),
        badgeVariant: 'danger',
        description: tr(
          'payments.meta.cancelledMobileDesc',
          'Order cancelled prior to payment settlement.'
        ),
      };
    default:
      return {
        label:
          method === 'cod'
            ? tr('payments.codPending', 'COD Pending')
            : tr('payments.unpaid', 'Unpaid'),
        badgeVariant: 'warning',
        description: tr('payments.meta.unpaidFallbackDesc', 'Payment verification pending.'),
      };
  }
};

export const isFarmerAcceptBlocked = (order: Pick<Order, 'payment_method' | 'payment_status'>): boolean => {
  const method = (order.payment_method || 'cod').toLowerCase();
  if (method !== 'online' && method !== 'upi') return false;
  const st = (order.payment_status || 'unpaid').toLowerCase();
  return st !== 'paid' && st !== 'legacy_unverified' && st !== 'partially_refunded';
};
