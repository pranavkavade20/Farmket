import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { AppProductCard } from '../components/ui/AppProductCard';
import SavedItemsScreen from '../app/saved';
import OrderDetailScreen from '../app/order/[id]';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockInvalidateQueries = jest.fn(async () => undefined);
const mockRefreshCart = jest.fn(async () => undefined);
const mockAddToCart = jest.fn(async () => undefined);
const mockSaveProduct = jest.fn(async (_slug: string) => ({ saved: true, slug: 'fresh-okra' }));
const mockUnsaveProduct = jest.fn(async (_slug: string) => ({ saved: false, slug: 'fresh-okra' }));
const mockFetchSavedProducts = jest.fn((_params?: unknown) => ({ count: 0, next: null, previous: null, results: [] as unknown[] }));
const mockFetchSavedFarmers = jest.fn((_params?: unknown) => ({ count: 0, next: null, previous: null, results: [] as unknown[] }));
const mockUnsaveFarmer = jest.fn(async (_id: number) => ({ saved: false }));
const mockFetchOrderDetail = jest.fn((_id?: number) => undefined as unknown);
const mockReorderOrder = jest.fn(async (_id: number) => undefined as unknown);

let mockUser: {
  id: number;
  username: string;
  user_type: 'buyer' | 'farmer';
  first_name?: string;
} | null = {
  id: 30,
  username: 'buyer_mob',
  user_type: 'buyer',
  first_name: 'Asha',
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => ({ id: '77' }),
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
  useAuth: () => ({ user: mockUser }),
}));

jest.mock('../context/CartContext', () => ({
  useCart: () => ({
    cart: null,
    loading: false,
    itemCount: 0,
    refreshCart: mockRefreshCart,
    addToCart: mockAddToCart,
  }),
}));

jest.mock('../api/products', () => {
  const actual = jest.requireActual('../api/products');
  return {
    ...actual,
    saveProduct: (slug: string) => mockSaveProduct(slug),
    unsaveProduct: (slug: string) => mockUnsaveProduct(slug),
    fetchSavedProducts: (params?: unknown) => mockFetchSavedProducts(params),
  };
});

jest.mock('../api/farmers', () => {
  const actual = jest.requireActual('../api/farmers');
  return {
    ...actual,
    unsaveFarmer: (id: number) => mockUnsaveFarmer(id),
    fetchSavedFarmers: (params?: unknown) => mockFetchSavedFarmers(params),
  };
});

jest.mock('../api/orders', () => {
  const actual = jest.requireActual('../api/orders');
  return {
    ...actual,
    fetchOrderDetail: (id: number) => mockFetchOrderDetail(id),
    reorderOrder: (id: number) => mockReorderOrder(id),
  };
});

jest.mock('../api/chat', () => ({
  getOrCreateConversation: jest.fn(async () => ({ id: 1 })),
}));

jest.mock('../components/ui/NotificationsModal', () => ({
  NotificationsModal: () => null,
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
  useMutation: () => ({
    mutate: jest.fn(),
    mutateAsync: jest.fn(async () => undefined),
    isPending: false,
  }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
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
  useInfiniteQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    if (queryKey[0] === 'saved-products') {
      return {
        data: { pages: [mockFetchSavedProducts()] },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
        fetchNextPage: jest.fn(),
        hasNextPage: false,
        isFetchingNextPage: false,
      };
    }
    if (queryKey[0] === 'saved-farmers') {
      return {
        data: { pages: [mockFetchSavedFarmers()] },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
        fetchNextPage: jest.fn(),
        hasNextPage: false,
        isFetchingNextPage: false,
      };
    }
    return {
      data: { pages: [] },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
      isRefetching: false,
      fetchNextPage: jest.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    };
  },
}));

const sampleProd = {
  id: 501,
  farmer: 7,
  farmer_name: 'Sahyadri Farm',
  farm_name: 'Sahyadri Greens',
  farm_location: 'Nashik',
  is_farmer_verified: true,
  is_saved: false,
  category: 1,
  category_name: 'Vegetables',
  name: 'Fresh Okra',
  slug: 'fresh-okra',
  description: 'Crisp okra',
  price: '45.00',
  unit: 'kg',
  stock_quantity: 12,
  minimum_order: 1,
  is_organic: true,
  is_available: true,
  images: [],
  reviews: [],
  in_stock: true,
};

describe('Mobile P7-BUY-01 Discovery, Saved Items & Safe Reorder', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = {
      id: 30,
      username: 'buyer_mob',
      user_type: 'buyer',
      first_name: 'Asha',
    };
    mockFetchSavedProducts.mockReturnValue({
      count: 1,
      next: null,
      previous: null,
      results: [{ ...sampleProd, is_saved: true }],
    });
    mockFetchSavedFarmers.mockReturnValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          id: 9,
          user: { id: 7, username: 'sahyadri', first_name: 'Rahul', last_name: 'Patil', user_type: 'farmer' },
          farm_name: 'Sahyadri Greens',
          farm_size: '5.00',
          location: 'Nashik',
          organic_certified: true,
          description: 'Organic produce',
          rating: '4.9',
          total_sales: 20,
          is_farmer_verified: true,
          is_saved: true,
        },
      ],
    });
  });

  it('toggles Buyer save/unsave cleanly on AppProductCard', async () => {
    const { getByLabelText } = await render(<AppProductCard product={sampleProd} />);
    await fireEvent.press(getByLabelText('Save Fresh Okra'));

    await waitFor(() => expect(mockSaveProduct).toHaveBeenCalledWith('fresh-okra'));
    await fireEvent.press(getByLabelText('Unsave Fresh Okra'));
    await waitFor(() => expect(mockUnsaveProduct).toHaveBeenCalledWith('fresh-okra'));
  });

  it('renders SavedItemsScreen tabs and blocks non-buyers safely', async () => {
    const { getByText } = await render(<SavedItemsScreen />);
    expect(getByText('Fresh Okra')).toBeTruthy();

    await fireEvent.press(getByText('Farms'));
    expect(getByText('Sahyadri Greens')).toBeTruthy();
    await fireEvent.press(getByText('Remove'));
    await waitFor(() => expect(mockUnsaveFarmer).toHaveBeenCalledWith(9));

    mockUser = { id: 7, username: 'farmer7', user_type: 'farmer' };
    const farmerView = await render(<SavedItemsScreen />);
    expect(farmerView.getByText('Buyer Feature')).toBeTruthy();
    expect(farmerView.queryByText('Fresh Okra')).toBeNull();
  });

  it('reorders previous order into basket and shows price/availability updates before checkout', async () => {
    mockFetchOrderDetail.mockReturnValue({
      id: 77,
      order_number: 'ORD-MOB77',
      status: 'delivered',
      payment_method: 'cod',
      payment_status: 'paid',
      total_amount: '90.00',
      delivery_address: 'Pune',
      created_at: '2026-12-01T10:00:00Z',
      items: [
        {
          id: 901,
          product: 501,
          product_name: 'Fresh Okra',
          farmer: 7,
          quantity: 2,
          price: '45.00',
          status: 'delivered',
          subtotal: '90.00',
        },
      ],
    });
    mockReorderOrder.mockResolvedValue({
      status: 'partial_reorder',
      message: 'Added 1 item(s) to your cart.',
      order_id: 77,
      order_number: 'ORD-MOB77',
      added_count: 1,
      skipped_count: 1,
      added_items: [
        {
          product_id: 501,
          slug: 'fresh-okra',
          product_name: 'Fresh Okra',
          unit: 'kg',
          requested_quantity: 2,
          added_quantity: 2,
          final_cart_quantity: 2,
          previous_price: '45.00',
          current_price: '55.00',
          price_changed: true,
          quantity_adjusted: false,
          is_prebooking: false,
        },
      ],
      adjusted_items: [],
      skipped_items: [
        {
          product_id: 502,
          product_name: 'Unavailable Peas',
          requested_quantity: 1,
          reason_code: 'out_of_stock',
          reason: 'Currently out of stock.',
        },
      ],
      cart: { id: 1, items: [], total_price: '110.00' },
    });

    const { getByText } = await render(<OrderDetailScreen />);
    await fireEvent.press(getByText('Reorder Items to Basket'));

    await waitFor(() => expect(mockReorderOrder).toHaveBeenCalledWith(77));
    await waitFor(() => expect(mockRefreshCart).toHaveBeenCalledTimes(1));
    expect(getByText(/Price updated:/i)).toBeTruthy();
    expect(getByText(/Currently out of stock/i)).toBeTruthy();

    await fireEvent.press(getByText('Review Basket'));
    expect(mockPush).toHaveBeenCalledWith('/cart');
  });

  it('hides save bookmark for farmers and keeps Review Basket CTA when already_in_cart', async () => {
    mockUser = { id: 7, username: 'farmer7', user_type: 'farmer' };
    const farmerCard = await render(<AppProductCard product={sampleProd} />);
    expect(farmerCard.queryByLabelText('Save Fresh Okra')).toBeNull();

    mockUser = { id: 30, username: 'buyer_mob', user_type: 'buyer', first_name: 'Asha' };
    mockFetchOrderDetail.mockReturnValue({
      id: 78,
      order_number: 'ORD-MOB78',
      status: 'delivered',
      payment_method: 'cod',
      payment_status: 'paid',
      total_amount: '90.00',
      delivery_address: 'Pune',
      created_at: '2026-12-01T10:00:00Z',
      items: [
        {
          id: 902,
          product: 501,
          product_name: 'Fresh Okra',
          farmer: 7,
          quantity: 2,
          price: '45.00',
          status: 'delivered',
          subtotal: '90.00',
        },
      ],
    });
    mockReorderOrder.mockResolvedValue({
      status: 'unavailable',
      message: 'Already in basket.',
      order_id: 78,
      order_number: 'ORD-MOB78',
      added_count: 0,
      skipped_count: 1,
      added_items: [],
      adjusted_items: [],
      skipped_items: [
        {
          product_id: 501,
          product_name: 'Fresh Okra',
          requested_quantity: 2,
          reason_code: 'already_in_cart',
          reason: 'Already in your cart (2 kg).',
        },
      ],
      cart: { id: 1, items: [], total_price: '90.00' },
    });

    const orderView = await render(<OrderDetailScreen />);
    await fireEvent.press(orderView.getByText('Reorder Items to Basket'));
    await waitFor(() => expect(mockReorderOrder).toHaveBeenCalledWith(78));
    expect(orderView.getByText(/Already in your cart/i)).toBeTruthy();
    expect(orderView.getByText('Review Basket')).toBeTruthy();
  });
});
