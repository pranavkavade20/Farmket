import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import hi from '../i18n/locales/hi.json';
import mr from '../i18n/locales/mr.json';
import { I18nProvider } from '../i18n/I18nContext';
import OrdersScreen from '../app/(tabs)/orders';
import OrderDetailScreen from '../app/order/[id]';
import type { Order } from '../api/orders';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockFetchOrders = jest.fn<Promise<Order[]>, []>(async () => []);
const mockFetchOrderDetail = jest.fn<Order | undefined, []>(() => undefined);

let mockUser: {
  id: number;
  username: string;
  user_type: 'buyer' | 'farmer';
  preferred_language?: 'en' | 'hi' | 'mr';
} | null = {
  id: 30,
  username: 'buyer_mr',
  user_type: 'buyer',
  preferred_language: 'mr',
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => ({ id: '301' }),
}));

jest.mock('expo-linking', () => ({
  createURL: (path: string) => `mobile://${path}`,
}));

jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(),
  openBrowserAsync: jest.fn(),
}));

jest.mock('../context/ThemeContext', () => {
  const { lightPalette } = jest.requireActual('../theme/colors');
  const { radius } = jest.requireActual('../theme/radius');
  const { typography } = jest.requireActual('../theme/typography');
  const { spacing } = jest.requireActual('../theme/spacing');
  const { shadows } = jest.requireActual('../theme/shadows');
  return {
    useTheme: () => ({
      colors: lightPalette,
      radius,
      typography,
      spacing,
      shadows,
      mode: 'light',
      setMode: jest.fn(),
      isDark: false,
    }),
  };
});

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, refreshProfile: jest.fn(async () => undefined) }),
}));

jest.mock('../context/CartContext', () => ({
  useCart: () => ({ itemCount: 0, refreshCart: jest.fn(async () => undefined) }),
}));

jest.mock('../utils/storage', () => ({
  storage: {
    getLocale: jest.fn(async () => 'hi'),
    setLocale: jest.fn(async () => undefined),
  },
}));

jest.mock('../api/auth', () => ({
  updateProfileApi: jest.fn(async () => undefined),
}));

jest.mock('../api/chat', () => ({
  getOrCreateConversation: jest.fn(async () => ({ id: 1 })),
}));

jest.mock('../components/ui/NotificationsModal', () => ({
  NotificationsModal: () => null,
}));

jest.mock('../api/orders', () => {
  const actual = jest.requireActual('../api/orders');
  return {
    ...actual,
    fetchOrders: () => mockFetchOrders(),
    fetchOrderDetail: () => mockFetchOrderDetail(),
  };
});

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn(async () => undefined) }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    if (queryKey[0] === 'orders') {
      return {
        data: [],
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
      };
    }
    if (queryKey[0] === 'order') {
      return {
        data: mockFetchOrderDetail(),
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
      };
    }
    return {
      data: [],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
      isRefetching: false,
    };
  },
}));

describe('Stage 3 Orders & Payments Localization (Mobile)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = {
      id: 30,
      username: 'buyer_mr',
      user_type: 'buyer',
      preferred_language: 'mr',
    };
  });

  it('localizes Mobile Orders screen for guest and Farmer views', async () => {
    mockUser = null;
    const guestView = await render(
      <I18nProvider>
        <OrdersScreen />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(guestView.getByText(hi.orders.guestTitle)).toBeTruthy();
    });

    mockUser = {
      id: 7,
      username: 'farmer_mr',
      user_type: 'farmer',
      preferred_language: 'mr',
    };
    const farmerView = await render(
      <I18nProvider>
        <OrdersScreen />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(farmerView.getByText(mr.orders.mobileTitleFarmer)).toBeTruthy();
      expect(farmerView.getByText(mr.orders.prebookBannerTitleFarmer)).toBeTruthy();
      expect(farmerView.getByText(mr.orders.emptyMobileFarmerTitle)).toBeTruthy();
    });
  });

  it('localizes Mobile OrderDetailScreen payment ledger, refunds, and actions in Marathi', async () => {
    mockFetchOrderDetail.mockReturnValue({
      id: 301,
      order_number: 'ORD-0301',
      status: 'delivered',
      payment_method: 'cod',
      payment_status: 'cod_pending',
      total_amount: '125000.00',
      delivery_address: 'Nashik',
      created_at: '2026-12-10T10:00:00Z',
      items: [
        {
          id: 701,
          product: 55,
          product_name: 'Onions',
          farmer: 7,
          quantity: 5,
          price: '25000.00',
          status: 'delivered',
          subtotal: '125000.00',
          cod_collected: false,
          product_details: { unit: 'kg', images: [] },
        },
      ],
      transactions: [
        {
          id: 1,
          order: 301,
          provider: 'razorpay',
          payment_method: 'online',
          provider_order_id: 'rzp_1',
          amount: '125000.00',
          currency: 'INR',
          status: 'failed',
          created_at: '2026-12-10T10:00:00Z',
          updated_at: '2026-12-10T10:00:00Z',
        },
      ],
      refunds: [
        {
          id: 9,
          order: 301,
          amount: '5000.00',
          status: 'failed',
          created_at: '2026-12-11T10:00:00Z',
          updated_at: '2026-12-11T10:00:00Z',
        },
      ],
    } as unknown as Order);

    const { getByText, getAllByText } = await render(
      <I18nProvider>
        <OrderDetailScreen />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(getByText(mr.orders.deliveryPaymentSection)).toBeTruthy();
      expect(getByText(mr.payments.ledger.mobileTitle)).toBeTruthy();
      expect(getByText(mr.refunds.failedAlertMobile)).toBeTruthy();
      expect(getByText(mr.payments.cashCollectionPendingBadge)).toBeTruthy();
      expect(getAllByText('₹1,25,000').length).toBeGreaterThan(0);
    });
  });
});
