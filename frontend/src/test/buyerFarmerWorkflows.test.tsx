import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ProductPurchasePanel } from '@/features/products/components/ProductPurchasePanel';
import type { Product, User } from '@/types';

const baseProduct = {
  id: 10,
  farmer: 4,
  farmer_name: 'Ramesh Patil',
  farm_name: 'Patil Organic Farm',
  farm_location: 'Nashik',
  category: 1,
  category_name: 'Vegetables',
  name: 'Organic Tomatoes',
  slug: 'organic-tomatoes-ramesh',
  description: 'Vine ripened tomatoes',
  price: '45.00',
  unit: 'kg',
  stock_quantity: 25,
  minimum_order: 1,
  is_organic: true,
  harvest_date: null,
  is_available: true,
  in_stock: true,
  market_state: 'AVAILABLE_NOW',
  images: [],
  views: 12,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
} as unknown as Product;

const makeUser = (userType: User['user_type'], id: number): User => ({
  id,
  username: `${userType}_${id}`,
  email: `${userType}${id}@farmket.test`,
  first_name: 'Test',
  last_name: 'User',
  full_name: 'Test User',
  gender: 'others',
  user_type: userType,
  phone_number: '+919876543210',
  address: 'Pune',
  profile_picture: null,
  is_verified: true,
  created_at: '2026-12-01T10:00:00Z',
});

const buyerUser = makeUser('buyer', 20);
const farmerUser = makeUser('farmer', 4);

const makeProps = (overrides: Partial<React.ComponentProps<typeof ProductPurchasePanel>> = {}) => ({
  product: baseProduct,
  growthDetails: null,
  user: buyerUser,
  formattedPrice: '₹45.00',
  avgRating: '4.8',
  reviewsCount: 5,
  quantity: 2,
  onDecreaseQuantity: vi.fn(),
  onIncreaseQuantity: vi.fn(),
  isFollowing: false,
  onAddToCart: vi.fn(),
  onOpenReservation: vi.fn(),
  onOpenWaitlist: vi.fn(),
  onToggleFollow: vi.fn(),
  onMessageFarmer: vi.fn(),
  onNavigateLogin: vi.fn(),
  ...overrides,
});

describe('Buyer and Farmer ProductPurchasePanel Workflows', () => {
  it('allows buyers to add available produce to cart', () => {
    const props = makeProps();
    render(
      <MemoryRouter>
        <ProductPurchasePanel {...props} />
      </MemoryRouter>
    );

    const buyBtn = screen.getByRole('button', { name: /Buy Now/i });
    fireEvent.click(buyBtn);
    expect(props.onAddToCart).toHaveBeenCalledTimes(1);
  });

  it('routes pre-bookable crops to unified Cart Pre-Book action for buyers', () => {
    const props = makeProps({
      product: {
        ...baseProduct,
        in_stock: false,
        stock_quantity: 0,
        available_quantity: 100,
        market_state: 'READY_FOR_PREBOOKING',
      } as Product,
    });
    render(
      <MemoryRouter>
        <ProductPurchasePanel {...props} />
      </MemoryRouter>
    );

    const reserveBtn = screen.getByRole('button', { name: /Reserve Harvest/i });
    fireEvent.click(reserveBtn);
    expect(props.onOpenReservation).toHaveBeenCalledTimes(1);
  });

  it('disables purchasing controls for Farmer accounts', () => {
    const props = makeProps({ user: farmerUser });
    render(
      <MemoryRouter>
        <ProductPurchasePanel {...props} />
      </MemoryRouter>
    );

    const disabledBtn = screen.getByRole('button', { name: /Farmers Cannot Buy/i });
    expect(disabledBtn).toBeDisabled();
  });

  it('prompts unauthenticated guests to sign in before purchasing', () => {
    const props = makeProps({ user: null });
    render(
      <MemoryRouter>
        <ProductPurchasePanel {...props} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Sign In to Buy/i }));
    expect(props.onNavigateLogin).toHaveBeenCalledTimes(1);
  });
});
