import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import FarmerProductsScreen from '../app/(tabs)/farmer-products';
import ProductDetailScreen from '../app/product/[id]';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockInvalidateQueries = jest.fn(async () => undefined);
const mockFetchProducts = jest.fn();
const mockQuickRestockProduct = jest.fn();
const mockDuplicateProduct = jest.fn();
const mockFetchInventoryHistory = jest.fn();
const mockFetchProductDetail = jest.fn();

let mockUser: { id: number; username: string; user_type: 'farmer' | 'buyer' } = {
  id: 88,
  username: 'farmer_sita',
  user_type: 'farmer',
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'fresh-okra' }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
  useMutation: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const key = Array.isArray(queryKey) ? queryKey[0] : '';
    if (key === 'farmer-products') {
      return {
        data: mockFetchProducts(),
        isLoading: false,
        isError: false,
        isRefetching: false,
        refetch: jest.fn(),
      };
    }
    if (key === 'inventory-history') {
      return {
        data: mockFetchInventoryHistory(),
        isLoading: false,
      };
    }
    if (key === 'product') {
      return {
        data: mockFetchProductDetail(),
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
      };
    }
    return { data: [], isLoading: false, isError: false, refetch: jest.fn() };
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
  useAuth: () => ({ user: mockUser }),
}));

jest.mock('../context/CartContext', () => ({
  useCart: () => ({
    cart: null,
    loading: false,
    itemCount: 0,
    refreshCart: jest.fn(),
    addToCart: jest.fn(),
  }),
}));

jest.mock('../api/products', () => {
  const actual = jest.requireActual('../api/products');
  return {
    ...actual,
    fetchProducts: (...args: unknown[]) => mockFetchProducts(...args),
    quickRestockProduct: (...args: unknown[]) => mockQuickRestockProduct(...args),
    duplicateProduct: (...args: unknown[]) => mockDuplicateProduct(...args),
    fetchInventoryHistory: (...args: unknown[]) => mockFetchInventoryHistory(...args),
    fetchProductDetail: (...args: unknown[]) => mockFetchProductDetail(...args),
  };
});

const farmerListing = {
  id: 301,
  name: 'Fresh Okra',
  slug: 'fresh-okra',
  description: 'Crisp morning picked bhindi.',
  price: '60.00',
  unit: 'kg',
  stock_quantity: 7,
  minimum_order: 1,
  category: 1,
  category_name: 'Vegetables',
  category_slug: 'vegetables',
  farmer: 88,
  farmer_name: 'Sita Deshmukh',
  is_organic: true,
  is_available: true,
  is_featured: false,
  harvest_date: '2026-04-12',
  harvest_grade: 'grade_a',
  shelf_life_days: 4,
  low_stock_threshold: 8,
  storage_tip: 'Store in breathable paper bag.',
  harvest_lot_code: 'LOT-OKRA-09',
  is_low_stock: true,
  images: [],
  views: 14,
  created_at: '2026-04-01T08:00:00Z',
  updated_at: '2026-04-01T08:00:00Z',
  is_upcoming_harvest: false,
  reserved_quantity: 0,
  available_quantity: 7,
  active_crop_growth_id: null,
  reservation_count: 0,
  is_prebookable: false,
};

describe('P7-FRM-01 Farmer Inventory & Lot Precision (Mobile)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = { id: 88, username: 'farmer_sita', user_type: 'farmer' };
    mockFetchProducts.mockReturnValue({ count: 1, next: null, previous: null, results: [farmerListing] });
    mockFetchInventoryHistory.mockReturnValue([
      {
        id: 11,
        delta: 10,
        previous_stock: 0,
        new_stock: 10,
        reason: 'quick_restock',
        lot_code: 'LOT-OKRA-09',
        created_at: '2026-04-10T07:00:00Z',
      },
    ]);
    mockFetchProductDetail.mockReturnValue(farmerListing);
  });

  it('triggers quick restock and duplicate from FarmerProductsScreen', async () => {
    mockQuickRestockProduct.mockResolvedValue({ ...farmerListing, stock_quantity: 17 });
    mockDuplicateProduct.mockResolvedValue({ ...farmerListing, id: 302, slug: 'fresh-okra-copy' });

    const { getByLabelText, getByText } = await render(<FarmerProductsScreen />);

    expect(getByText(/Lot LOT-OKRA-09/i)).toBeTruthy();

    await fireEvent.press(getByLabelText('Quick restock Fresh Okra'));
    await fireEvent.press(getByText('Apply Restock'));

    await waitFor(() => {
      expect(mockQuickRestockProduct).toHaveBeenCalledWith(
        'fresh-okra',
        expect.objectContaining({
          add_quantity: 10,
          harvest_lot_code: 'LOT-OKRA-09',
          reason: 'quick_restock',
        })
      );
    });

    await fireEvent.press(getByLabelText('Duplicate Fresh Okra'));
    await waitFor(() => {
      expect(mockDuplicateProduct).toHaveBeenCalledWith('fresh-okra');
    });
  });

  it('displays grade, shelf life, lot code, and storage tip on Mobile product detail', async () => {
    mockUser = { id: 12, username: 'buyer_ram', user_type: 'buyer' };
    const { getByText } = await render(<ProductDetailScreen />);

    expect(getByText('Grade A')).toBeTruthy();
    expect(getByText('Best within 4 days')).toBeTruthy();
    expect(getByText('Lot LOT-OKRA-09')).toBeTruthy();
    expect(getByText(/Store in breathable paper bag\./i)).toBeTruthy();
  });
});
