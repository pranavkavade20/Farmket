import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { FarmFeedView } from '../components/social/FarmFeedView';
import ProductDetailScreen from '../app/product/[id]';

const mockPush = jest.fn();
const mockFetchFeed = jest.fn();
const mockFetchSavedPosts = jest.fn();
const mockFetchProductDetail = jest.fn();
const mockFetchMandiComparison = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'red-tomato' }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
  useMutation: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const key = Array.isArray(queryKey) ? queryKey[0] : '';
    if (key === 'social-feed') {
      const tab = queryKey[1];
      return {
        data: tab === 'saved' ? mockFetchSavedPosts() : mockFetchFeed('posts/feed/', undefined, tab === 'following'),
        isLoading: false,
        isError: false,
        isRefetching: false,
        refetch: jest.fn(),
      };
    }
    if (key === 'product') {
      return { data: mockFetchProductDetail(), isLoading: false, isError: false, refetch: jest.fn() };
    }
    if (key === 'mandi-comparison') {
      return { data: mockFetchMandiComparison() };
    }
    return { data: undefined, isLoading: false, isError: false, refetch: jest.fn() };
  },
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
  useAuth: () => ({ user: { id: 42, username: 'buyer_eng', user_type: 'buyer' } }),
}));

jest.mock('../context/CartContext', () => ({
  useCart: () => ({ cart: null, loading: false, itemCount: 0, refreshCart: jest.fn(), addToCart: jest.fn() }),
}));

jest.mock('../api/social', () => {
  const actual = jest.requireActual('../api/social');
  return {
    ...actual,
    fetchFeed: (...args: unknown[]) => mockFetchFeed(...args),
    fetchSavedPosts: (...args: unknown[]) => mockFetchSavedPosts(...args),
  };
});

jest.mock('../api/products', () => {
  const actual = jest.requireActual('../api/products');
  return {
    ...actual,
    fetchProductDetail: () => mockFetchProductDetail(),
    fetchMandiComparison: () => mockFetchMandiComparison(),
  };
});

describe('P7-RET-01 & P7-MND-01 Followed Feed & Mandi Comparison (Mobile)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchFeed.mockReturnValue({ next: null, previous: null, results: [] });
    mockFetchSavedPosts.mockReturnValue({ next: null, previous: null, results: [] });
  });

  it('switches FarmFeedView to Following tab and passes followingOnly=true', async () => {
    const { getByText } = await render(<FarmFeedView />);
    await fireEvent.press(getByText('Following'));
    await waitFor(() => {
      expect(mockFetchFeed).toHaveBeenCalledWith('posts/feed/', undefined, true);
    });
  });

  it('displays local mandi reference comparison card on Mobile ProductDetailScreen', async () => {
    mockFetchProductDetail.mockReturnValue({
      id: 1,
      name: 'Red Tomato',
      slug: 'red-tomato',
      description: 'Farm fresh tomato.',
      price: '36.00',
      unit: 'kg',
      stock_quantity: 20,
      is_organic: true,
      is_available: true,
      in_stock: true,
      images: [],
      reviews: [],
      farmer: 2,
      farmer_name: 'Vikram',
    });
    mockFetchMandiComparison.mockReturnValue({
      comparable: true,
      product_id: 1,
      product_slug: 'red-tomato',
      product_price: '36.00',
      unit: 'kg',
      primary_benchmark: {
        id: 10,
        commodity_name: 'Red Tomato',
        market_name: 'Pune APMC',
        state: 'Maharashtra',
        unit: 'kg',
        min_price: '30.00',
        modal_price: '40.00',
        max_price: '48.00',
        reference_date: '2026-04-12',
        source_label: 'Pune Reference Benchmark',
      },
      delta_percent: -10,
      price_position: 'below_mandi',
      source_label: 'Pune Reference Benchmark',
      reference_date: '2026-04-12',
    });

    const { getByText } = await render(<ProductDetailScreen />);
    expect(getByText('vs. Local Mandi Reference')).toBeTruthy();
    expect(getByText('10% below mandi')).toBeTruthy();
    expect(getByText(/Pune APMC modal:/i)).toBeTruthy();
  });
});
