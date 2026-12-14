import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import FarmerDashboardScreen from '../app/(tabs)/farmer-dashboard';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockInvalidateQueries = jest.fn(async () => undefined);

const mockFarmerUser = {
  id: 88,
  username: 'green_valley',
  email: 'farmer@farmket.test',
  first_name: 'Ramesh',
  last_name: 'Patil',
  full_name: 'Ramesh Patil',
  farm_name: 'Green Valley Farm',
  address: 'Kolhapur, Maharashtra',
  user_type: 'farmer' as const,
  is_verified: true,
  is_farmer_verified: true,
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const key = Array.isArray(queryKey) ? queryKey[0] : '';
    if (key === 'farmer-dashboard-stats') {
      return {
        data: { total_orders: 2, pending_orders: 1, total_products: 2, total_revenue: 4500 },
        isLoading: false,
        refetch: jest.fn(),
        isRefetching: false,
      };
    }
    if (key === 'farmer-analytics-summary') {
      return { data: { kpis: { total_revenue: 4500 } } };
    }
    if (key === 'orders') {
      return {
        data: [
          {
            id: 101,
            order_number: 'ORD-101',
            status: 'PENDING',
            total_amount: '1200.00',
            created_at: '2026-04-10T09:00:00Z',
            items: [],
          },
        ],
        refetch: jest.fn(),
      };
    }
    if (key === 'farmer-products-preview' || key === 'farmer-store-products') {
      return {
        data: {
          results: [
            {
              id: 1,
              name: 'Organic Tomatoes',
              slug: 'organic-tomatoes',
              price: '45.00',
              unit: 'kg',
              stock_quantity: 40,
              is_available: true,
              images: [],
            },
            {
              id: 2,
              name: 'Fresh Spinach',
              slug: 'fresh-spinach',
              price: '30.00',
              unit: 'bunch',
              stock_quantity: 0,
              is_available: false,
              images: [],
            },
          ],
        },
        refetch: jest.fn(),
      };
    }
    if (key === 'farmer-crops-preview' || key === 'farmer-store-crops') {
      return {
        data: {
          results: [
            {
              id: 12,
              crop_name: 'Kesar Mango',
              stage: 'GROWING',
              progress: 65,
            },
          ],
        },
        refetch: jest.fn(),
      };
    }
    if (key === 'farmer-profile') {
      return {
        data: {
          id: 5,
          user: mockFarmerUser,
          farm_name: 'Green Valley Farm',
          farm_size: '5 Acres',
          location: 'Kolhapur, Maharashtra',
          organic_certified: true,
          description: 'Direct-from-farm seasonal harvests.',
          rating: 4.8,
          total_sales: 18,
          is_farmer_verified: true,
        },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
      };
    }
    return { data: [], refetch: jest.fn() };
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
      isReduceMotionEnabled: true,
    }),
  };
});

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockFarmerUser }),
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

jest.mock('../components/navigation/TopBarActions', () => ({
  TopBarActions: () => null,
}));

describe('FarmerDashboardScreen UX & Navigation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('consolidates duplicate Quick Operations while preserving all distinct navigation routes', async () => {
    const { getByText, queryByText } = await render(<FarmerDashboardScreen />);

    // Consolidated Quick Operations shows the 4 distinct secondary destinations
    expect(getByText('Pre-Bookings')).toBeTruthy();
    expect(getByText('My Posts')).toBeTruthy();
    expect(getByText('Farm Feed')).toBeTruthy();
    expect(getByText('Marketplace')).toBeTruthy();

    // Redundant shortcuts removed from Quick Operations
    expect(queryByText('My Products')).toBeNull();
    expect(queryByText('Add Produce')).toBeNull();
    expect(queryByText('Live Crops')).toBeNull();
    expect(queryByText('Analytics')).toBeNull();

    // Edit profile and View storefront removed from Dashboard header in favor of Add New Produce & + Track Crop
    expect(queryByText('Edit profile')).toBeNull();
    expect(queryByText('View storefront')).toBeNull();

    // Primary dashboard actions and metric cards preserve all navigation destinations
    await fireEvent.press(getByText('Add New Produce'));
    expect(mockPush).toHaveBeenCalledWith('/farmer/product-form');

    await fireEvent.press(getByText('+ Track Crop'));
    expect(mockPush).toHaveBeenCalledWith('/farmer/add-crop');

    await fireEvent.press(getByText('Revenue'));
    expect(mockPush).toHaveBeenCalledWith('/farmer/analytics');

    await fireEvent.press(getByText('Live Listings'));
    expect(mockPush).toHaveBeenCalledWith('/(tabs)/farmer-products');

    await fireEvent.press(getByText('Crop Batches'));
    expect(mockPush).toHaveBeenCalledWith('/farmer/crops');

    await fireEvent.press(getByText('Pre-Bookings'));
    expect(mockPush).toHaveBeenCalledWith('/prebookings');
  });

  it('switches cleanly across Overview, Orders, and Farm Stock storefront tabs', async () => {
    const { getByLabelText, getByText } = await render(<FarmerDashboardScreen />);

    await fireEvent.press(getByLabelText('Orders'));
    await waitFor(() => {
      expect(getByText('Incoming Orders')).toBeTruthy();
    });

    await fireEvent.press(getByLabelText('Farm Stock'));
    await waitFor(() => {
      expect(getByText('Manage Products')).toBeTruthy();
      expect(getByText('Share Storefront')).toBeTruthy();
    });
  });
});
