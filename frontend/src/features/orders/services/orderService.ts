import api from '@/lib/api';
import type {
  InvoiceRecord,
  Order,
  PaginatedResponse,
  PaymentTransaction,
  RefundRecord,
} from '@/types';

// ── Cart types aligned with Django models ─────────────────────────────────────
export interface CartItemDetail {
  id: number;
  cart: number;
  product: number;
  product_details: {
    id: number;
    name: string;
    slug: string;
    price: string;
    unit: string;
    farmer_name: string;
    images: { id: number; image: string; is_primary: boolean }[];
    in_stock: boolean;
    stock_quantity: number;
  };
  quantity: number;
  added_at: string;
  subtotal: number;
  is_prebooking: boolean;
  crop_growth: number | null;
}

export interface Cart {
  id: number;
  buyer: number;
  created_at: string;
  items: CartItemDetail[];
  total_price: number;
}

export interface PlaceOrderPayload {
  delivery_address: string;
  payment_method: 'cod' | 'online' | 'upi';
  notes?: string;
  delivery_slot_id?: number | null;
}

export interface ShipmentUpdatePayload {
  courier_name?: string;
  tracking_number?: string;
  tracking_url?: string;
  shipment_notes?: string;
  estimated_delivery_at?: string | null;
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

export const orderService = {
  // ── Cart ──────────────────────────────────────────────────────────────────
  getCart: async (): Promise<Cart> => {
    const res = await api.get<Cart>('/orders/carts/');
    // CartViewSet returns a single object (get_object uses get_or_create)
    return res.data;
  },

  addToCart: async (productId: number, quantity = 1, is_prebooking = false): Promise<CartItemDetail> => {
    const res = await api.post<CartItemDetail>('/orders/carts/add-item/', {
      product_id: productId,
      quantity,
      is_prebooking,
    });
    return res.data;
  },

  updateCartItem: async (itemId: number, quantity: number): Promise<CartItemDetail> => {
    const res = await api.patch<CartItemDetail>(`/orders/cart-items/${itemId}/`, { quantity });
    return res.data;
  },

  removeCartItem: async (itemId: number): Promise<void> => {
    await api.delete(`/orders/cart-items/${itemId}/`);
  },

  // ── Orders ────────────────────────────────────────────────────────────────
  getOrders: async (params?: {
    payment_status?: string;
    refund_status?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<Order>> => {
    const allResults: Order[] = [];
    let page = params?.page ?? 1;
    let totalCount = 0;
    let hasMore = true;
    const maxPages = 10;

    while (hasMore && page <= maxPages) {
      const res = await api.get<PaginatedResponse<Order> | Order[]>('/orders/orders/', {
        params: { ...params, page, page_size: params?.page_size ?? 100 },
      });
      if (Array.isArray(res.data)) {
        return {
          count: res.data.length,
          next: null,
          previous: null,
          results: res.data,
        };
      }
      const results = res.data.results || [];
      allResults.push(...results);
      totalCount = res.data.count ?? allResults.length;
      if (!res.data.next || params?.page !== undefined || results.length === 0) {
        hasMore = false;
      } else {
        page += 1;
      }
    }

    return {
      count: totalCount,
      next: null,
      previous: null,
      results: allResults,
    };
  },

  getOrder: async (id: number): Promise<Order> => {
    const res = await api.get<Order>(`/orders/orders/${id}/`);
    return res.data;
  },

  placeOrder: async (payload: PlaceOrderPayload): Promise<Order> => {
    const res = await api.post<Order>('/orders/orders/', payload);
    return res.data;
  },

  cancelOrder: async (id: number): Promise<Order> => {
    const res = await api.patch<Order>(`/orders/orders/${id}/cancel/`);
    return res.data;
  },

  updateItemStatus: async (
    itemId: number,
    status: string,
    shipmentData?: ShipmentUpdatePayload
  ): Promise<void> => {
    await api.post(`/orders/order-items/${itemId}/transition_status/`, {
      status,
      ...(shipmentData || {}),
    });
  },

  updateItemShipment: async (
    itemId: number,
    shipmentData: ShipmentUpdatePayload
  ): Promise<void> => {
    await api.patch(`/orders/order-items/${itemId}/shipment/`, shipmentData);
  },

  // ── Payments, Invoices & Refunds ──────────────────────────────────────────
  retryPayment: async (orderId: number): Promise<Order> => {
    const res = await api.post<Order>(`/orders/orders/${orderId}/retry-payment/`);
    return res.data;
  },

  verifyPayment: async (payload: {
    provider_order_id: string;
    provider_payment_id: string;
    provider_signature: string;
  }): Promise<{ status: string; order: Order; transaction: PaymentTransaction; invoice?: InvoiceRecord | null }> => {
    const res = await api.post('/orders/payments/verify/', payload);
    return res.data;
  },

  failPayment: async (payload: {
    provider_order_id: string;
    reason?: string;
    cancelled?: boolean;
  }): Promise<{ status: string; order: Order; transaction: PaymentTransaction }> => {
    const res = await api.post('/orders/payments/fail/', payload);
    return res.data;
  },

  completeSandboxPayment: async (payload: {
    provider_order_id: string;
    outcome: 'success' | 'failed' | 'cancelled';
    failure_reason?: string;
  }): Promise<{ status: string; order: Order; transaction: PaymentTransaction; invoice?: InvoiceRecord | null }> => {
    const res = await api.post('/orders/payments/sandbox/complete/', payload);
    return res.data;
  },

  getTransactions: async (orderId: number): Promise<{
    order_id: number;
    order_number: string;
    payment_status: string;
    refunded_amount: string;
    transactions: PaymentTransaction[];
    refunds: RefundRecord[];
  }> => {
    const res = await api.get(`/orders/orders/${orderId}/transactions/`);
    return res.data;
  },

  getInvoice: async (orderId: number): Promise<InvoiceRecord> => {
    const res = await api.get<InvoiceRecord>(`/orders/orders/${orderId}/invoice/`);
    return res.data;
  },

  downloadInvoicePdf: async (orderId: number, invoiceNumber?: string | null): Promise<void> => {
    const res = await api.get<Blob>(`/orders/orders/${orderId}/invoice/download/`, {
      responseType: 'blob',
    });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Farmket-Invoice-${invoiceNumber || orderId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  retryFailedRefund: async (refundId: number): Promise<{
    refund: RefundRecord;
    order_payment_status: string;
    order_refunded_amount: string;
  }> => {
    const res = await api.post(`/orders/refunds/${refundId}/retry/`);
    return res.data;
  },

  confirmCodPayment: async (orderId: number, itemIds?: number[]): Promise<Order> => {
    const res = await api.post<Order>(
      `/orders/orders/${orderId}/confirm-cod-payment/`,
      itemIds ? { item_ids: itemIds } : {}
    );
    return res.data;
  },

  reorderOrder: async (orderId: number): Promise<ReorderResult> => {
    const res = await api.post<ReorderResult>(`/orders/orders/${orderId}/reorder/`);
    return res.data;
  },
};
