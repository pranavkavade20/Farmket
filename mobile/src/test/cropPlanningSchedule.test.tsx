import React from 'react';
import { render } from '@testing-library/react-native';
import { FarmerCropsView } from '../components/crops/FarmerCropsView';
import ProductDetailScreen from '../app/product/[id]';

const mockFetchCrops = jest.fn();
const mockFetchReservations = jest.fn();
const mockFetchCropPlanningSummary = jest.fn();
const mockFetchProductDetail = jest.fn();

let mockUser: { id: number; username: string; user_type: 'farmer' | 'buyer' } = {
  id: 19,
  username: 'farmer_crop',
  user_type: 'farmer',
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'summer-bajra' }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
  useMutation: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const key = Array.isArray(queryKey) ? queryKey[0] : '';
    if (key === 'farmer-crops') return { data: mockFetchCrops(), isLoading: false, isError: false, isRefetching: false, refetch: jest.fn() };
    if (key === 'farmer-reservations') return { data: mockFetchReservations(), isLoading: false, isRefetching: false, refetch: jest.fn() };
    if (key === 'farmer-crop-planning-summary') return { data: mockFetchCropPlanningSummary() };
    if (key === 'product') return { data: mockFetchProductDetail(), isLoading: false, isError: false, refetch: jest.fn() };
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
  useCart: () => ({ cart: null, loading: false, itemCount: 0, refreshCart: jest.fn(), addToCart: jest.fn() }),
}));

jest.mock('../api/crops', () => {
  const actual = jest.requireActual('../api/crops');
  return {
    ...actual,
    fetchCrops: () => mockFetchCrops(),
    fetchReservations: () => mockFetchReservations(),
    fetchCropPlanningSummary: () => mockFetchCropPlanningSummary(),
  };
});

jest.mock('../api/products', () => {
  const actual = jest.requireActual('../api/products');
  return {
    ...actual,
    fetchProductDetail: () => mockFetchProductDetail(),
  };
});

describe('P7-CRP-01 Crop Planning & Schedule Cutoff (Mobile)', () => {
  it('renders Harvest Schedule Health KPI strip in FarmerCropsView', async () => {
    mockUser = { id: 19, username: 'farmer_crop', user_type: 'farmer' };
    mockFetchCrops.mockReturnValue({ count: 0, next: null, previous: null, results: [] });
    mockFetchReservations.mockReturnValue([]);
    mockFetchCropPlanningSummary.mockReturnValue({
      as_of_ist_date: '2026-04-15',
      summary: {
        total_batches: 3,
        active_batches: 2,
        harvested_batches: 1,
        overdue_batches: 1,
        upcoming_7d_batches: 1,
        cutoff_locked_batches: 1,
        total_expected_yield: 150,
        total_reserved_yield: 45,
        avg_harvest_variance_days: 0,
      },
    });

    const { getByText } = await render(<FarmerCropsView showBack={false} />);
    expect(getByText('Harvest Schedule Health')).toBeTruthy();
    expect(getByText(/1 overdue/i)).toBeTruthy();
    expect(getByText(/1 cutoff closed/i)).toBeTruthy();
  });

  it('displays pre-booking cutoff closed badge on Mobile product detail', async () => {
    mockUser = { id: 25, username: 'buyer_mob', user_type: 'buyer' };
    mockFetchProductDetail.mockReturnValue({
      id: 90,
      name: 'Summer Bajra',
      slug: 'summer-bajra',
      description: 'Pearl millet',
      price: '70.00',
      unit: 'kg',
      stock_quantity: 0,
      is_organic: true,
      is_available: true,
      images: [],
      reviews: [],
      in_stock: false,
      farmer: 19,
      farmer_name: 'Ramesh',
      market_state: 'READY_FOR_PREBOOKING',
      crop_stage: 'GROWING',
      progress_percentage: 50,
      harvest_countdown: 2,
      is_prebookable: false,
      prebook_cutoff_days: 3,
      prebook_closes_on: '2026-04-14',
      is_prebook_cutoff_reached: true,
      expected_harvest_date: '2026-04-17',
    });

    const { getByText, queryByText } = await render(<ProductDetailScreen />);
    expect(getByText(/Pre-booking closed \(/i)).toBeTruthy();
    expect(getByText('Pre-booking Closed')).toBeTruthy();
    expect(queryByText('Pre-Book to Basket')).toBeNull();
  });
});
