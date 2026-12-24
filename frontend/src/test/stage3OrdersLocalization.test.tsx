import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import hi from '@/i18n/locales/hi.json';
import mr from '@/i18n/locales/mr.json';
import { I18nProvider, useI18n } from '@/i18n/I18nContext';
import type { Order, PaymentSession } from '@/types';

const mockGetOrders = vi.fn();
const mockGetOrder = vi.fn();
const mockRetryFailedRefund = vi.fn();
const mockConfirmCodPayment = vi.fn();
const mockCompleteSandboxPayment = vi.fn();

let mockUser: {
  id: number;
  user_type: 'buyer' | 'farmer' | 'admin';
  username: string;
  email: string;
  preferred_language?: 'en' | 'hi' | 'mr';
} | null = {
  id: 1,
  user_type: 'admin',
  username: 'admin_demo',
  email: 'admin@farmket.test',
  preferred_language: 'en',
};

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockUser, updateUser: vi.fn(), logout: vi.fn() }),
  authService: { updateProfile: vi.fn(async () => mockUser) },
}));

vi.mock('@/features/buyer', () => ({
  useCart: () => ({ refreshCart: vi.fn() }),
}));

vi.mock('@/features/chat/services/chatService', () => ({
  chatService: { getOrCreateConversation: vi.fn(async () => ({ id: 9 })) },
}));

vi.mock('@/features/orders', async () => {
  const actual = await vi.importActual<typeof import('@/features/orders')>('@/features/orders');
  return {
    ...actual,
    orderService: {
      getOrders: (...args: unknown[]) => mockGetOrders(...args),
      getOrder: (...args: unknown[]) => mockGetOrder(...args),
      retryFailedRefund: (...args: unknown[]) => mockRetryFailedRefund(...args),
      confirmCodPayment: (...args: unknown[]) => mockConfirmCodPayment(...args),
      completeSandboxPayment: (...args: unknown[]) => mockCompleteSandboxPayment(...args),
      updateItemStatus: vi.fn(),
      cancelOrder: vi.fn(),
      retryPayment: vi.fn(),
      downloadInvoicePdf: vi.fn(),
      reorderOrder: vi.fn(),
      verifyPayment: vi.fn(),
      failPayment: vi.fn(),
    },
  };
});

import Orders from '@/features/orders/pages/Orders';
import OrderDetail from '@/features/orders/pages/OrderDetail';
import { PaymentGatewayModal } from '@/features/orders/components/PaymentGatewayModal';

const sampleOrder: Order = {
  id: 301,
  order_number: 'ORD-0301',
  buyer: 22,
  buyer_details: {
    id: 22,
    username: 'asha_b',
    full_name: 'Asha Deshmukh',
    email: 'asha@farmket.test',
    phone_number: '+919999900001',
  },
  status: 'delivered',
  payment_method: 'cod',
  payment_status: 'cod_pending',
  total_amount: '125000.00',
  delivery_address: 'Nashik Road 422101',
  created_at: '2026-12-10T10:00:00Z',
  updated_at: '2026-12-12T10:00:00Z',
  items: [
    {
      id: 701,
      order: 301,
      product: 55,
      product_name: 'Organic Tomatoes',
      farmer: 7,
      quantity: 10,
      price: '12500.00',
      price_at_purchase: '12500.00',
      status: 'delivered',
      subtotal: 125000,
      cod_collected: false,
      product_details: { id: 55, name: 'Organic Tomatoes', unit: 'kg', is_organic: true, images: [] } as never,
      status_history: [
        {
          id: 901,
          previous_status: 'shipped',
          new_status: 'delivered',
          updated_by_name: 'Ramesh',
          timestamp: '2026-12-12T10:00:00Z',
        },
      ],
    },
  ],
  transactions: [
    {
      id: 1,
      order: 301,
      provider: 'razorpay',
      payment_method: 'online',
      provider_order_id: 'order_rzp_1',
      amount: '125000.00',
      currency: 'INR',
      status: 'failed',
      created_at: '2026-12-10T10:00:00Z',
      updated_at: '2026-12-10T10:01:00Z',
    },
  ],
  refunds: [
    {
      id: 44,
      order: 301,
      amount: '5000.00',
      status: 'failed',
      created_at: '2026-12-12T12:00:00Z',
      updated_at: '2026-12-12T12:00:00Z',
    },
  ],
};

const LocaleSwitchBtn: React.FC<{ target: 'hi' | 'mr' | 'en' }> = ({ target }) => {
  const { setLocale } = useI18n();
  return (
    <button type="button" onClick={() => void setLocale(target, { syncServer: false })}>
      Switch-{target}
    </button>
  );
};

describe('Stage 3 Orders & Payments Localization (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    mockGetOrders.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [sampleOrder],
    });
    mockGetOrder.mockResolvedValue(sampleOrder);
  });

  it('localizes Admin Web Orders listing and preserves search query without refetching on language switch', async () => {
    const user = userEvent.setup();
    mockUser = {
      id: 1,
      user_type: 'admin',
      username: 'admin_demo',
      email: 'admin@farmket.test',
      preferred_language: 'en',
    };

    render(
      <MemoryRouter initialEntries={['/dashboard/admin/orders?search=ORD-0301']}>
        <I18nProvider>
          <LocaleSwitchBtn target="hi" />
          <LocaleSwitchBtn target="mr" />
          <Orders />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Platform Orders & Refunds')).toBeInTheDocument();
    expect(screen.getByText('Admin Console')).toBeInTheDocument();
    expect(mockGetOrders).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Switch-hi' }));

    await waitFor(() => {
      expect(screen.getByText(hi.orders.titleAdmin)).toBeInTheDocument();
      expect(screen.getByText(hi.orders.badgeAdmin)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: hi.refunds.filterFailedBtn })).toBeInTheDocument();
      expect(screen.getByText(hi.refunds.badgeFailed)).toBeInTheDocument();
    });
    expect(screen.getByDisplayValue('ORD-0301')).toBeInTheDocument();
    expect(mockGetOrders).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Switch-mr' }));
    await waitFor(() => {
      expect(screen.getByText(mr.orders.titleAdmin)).toBeInTheDocument();
      expect(screen.getByText(mr.orders.badgeAdmin)).toBeInTheDocument();
    });
    expect(mockGetOrders).toHaveBeenCalledTimes(1);
  });

  it('localizes Buyer and Farmer Orders empty states in Hindi and Marathi', async () => {
    mockGetOrders.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    mockUser = {
      id: 7,
      user_type: 'farmer',
      username: 'farmer_mr',
      email: 'farmer@farmket.test',
      preferred_language: 'mr',
    };

    const { unmount } = render(
      <MemoryRouter>
        <I18nProvider>
          <Orders />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(mr.orders.titleFarmer)).toBeInTheDocument();
    expect(screen.getByText(mr.orders.badgeFarmer)).toBeInTheDocument();
    expect((await screen.findAllByText(mr.orders.emptyTitle)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(mr.orders.emptyFarmerDesc).length).toBeGreaterThan(0);
    unmount();

    mockUser = {
      id: 22,
      user_type: 'buyer',
      username: 'buyer_hi',
      email: 'buyer@farmket.test',
      preferred_language: 'hi',
    };
    render(
      <MemoryRouter>
        <I18nProvider>
          <Orders />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(hi.orders.titleBuyer)).toBeInTheDocument();
    expect(screen.getByText(hi.orders.badgeBuyer)).toBeInTheDocument();
    expect((await screen.findAllByText(hi.orders.emptyBuyerDesc)).length).toBeGreaterThan(0);
  });

  it('localizes OrderDetail timeline, COD collection, transactions, refunds retry, and INR format in Marathi', async () => {
    mockUser = {
      id: 1,
      user_type: 'admin',
      username: 'admin_mr',
      email: 'admin@farmket.test',
      preferred_language: 'mr',
    };

    render(
      <MemoryRouter initialEntries={['/dashboard/admin/orders/301']}>
        <I18nProvider>
          <Routes>
            <Route path="/dashboard/admin/orders/:id" element={<OrderDetail />} />
          </Routes>
        </I18nProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('ORD-0301')).toBeInTheDocument();
    expect(screen.getByText(mr.orders.timelineHeader)).toBeInTheDocument();
    expect(screen.getByText(mr.refunds.failedAlertTitle)).toBeInTheDocument();
    expect(screen.getByText(mr.payments.ledger.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr.payments.confirmCashCollectedBtn })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr.refunds.retryBtn })).toBeInTheDocument();
    expect(screen.getAllByText('₹1,25,000').length).toBeGreaterThan(0);
    expect(screen.getByText('₹5,000 परतावा')).toBeInTheDocument();
  });

  it('localizes PaymentGatewayModal in both Sandbox and Razorpay modes', () => {
    mockUser = {
      id: 22,
      user_type: 'buyer',
      username: 'buyer_hi',
      email: 'buyer@farmket.test',
      preferred_language: 'hi',
    };

    const sandboxSession: PaymentSession = {
      provider: 'sandbox',
      transaction_id: 1,
      order_id: 301,
      order_number: 'ORD-0301',
      provider_order_id: 'sbx_301',
      amount: '125000.00',
      amount_paise: 12500000,
      currency: 'INR',
      key_id: '',
      sandbox_mode: true,
      hosted_checkout_url: '',
      hosted_checkout_token: '',
    };

    const { rerender } = render(
      <I18nProvider>
        <PaymentGatewayModal
          session={sandboxSession}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          onFailureOrCancel={vi.fn()}
        />
      </I18nProvider>
    );

    expect(screen.getByText(hi.payments.gateway.sandboxTitle)).toBeInTheDocument();
    expect(screen.getByText(hi.payments.gateway.sandboxBadge)).toBeInTheDocument();
    expect(screen.getByText('₹1,25,000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hi.payments.gateway.simulateSuccessBtn })).toBeInTheDocument();

    rerender(
      <I18nProvider>
        <PaymentGatewayModal
          session={{ ...sandboxSession, provider: 'razorpay', sandbox_mode: false, key_id: 'rzp_test_123' }}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          onFailureOrCancel={vi.fn()}
        />
      </I18nProvider>
    );

    expect(screen.getByText(hi.payments.gateway.razorpayTitle)).toBeInTheDocument();
    expect(screen.getByText(hi.payments.gateway.razorpayBadge)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hi.payments.gateway.payWithRazorpayBtn })).toBeInTheDocument();
  });
});
