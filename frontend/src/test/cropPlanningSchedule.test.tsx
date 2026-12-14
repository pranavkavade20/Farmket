import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import type { Product } from '@/types';
import { ProductPurchasePanel } from '@/features/products/components/ProductPurchasePanel';
import { trackingSchema } from '@/features/crops/schemas/cropSchemas';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 5, user_type: 'buyer', username: 'buyer_u' }, isAuthenticated: true }),
}));

vi.mock('@/features/cart', () => ({
  useCart: () => ({ addToCart: vi.fn(), items: [] }),
}));

const cutoffProduct: Product = {
  id: 90,
  farmer: 2,
  farmer_name: 'Suresh',
  category: 1,
  category_name: 'Grains',
  name: 'Summer Bajra',
  slug: 'summer-bajra',
  description: 'Rainfed pearl millet.',
  price: '70.00',
  unit: 'kg',
  stock_quantity: 0,
  minimum_order: 1,
  is_organic: true,
  harvest_date: null,
  is_available: true,
  in_stock: false,
  views: 5,
  created_at: '2026-04-01T00:00:00Z',
  updated_at: '2026-04-01T00:00:00Z',
  images: [],
  reviews: [],
  market_state: 'READY_FOR_PREBOOKING',
  crop_stage: 'GROWING',
  progress_percentage: 50,
  harvest_countdown: 2,
  reservation_count: 3,
  reserved_quantity: 10,
  available_quantity: 25,
  is_prebookable: false,
  prebook_cutoff_days: 3,
  prebook_closes_on: '2026-04-14',
  is_prebook_cutoff_reached: true,
  expected_harvest_date: '2026-04-17',
  is_following: false,
  active_crop_growth_id: 77,
};

describe('P7-CRP-01 Crop Planning & Pre-Book Cutoff (Web)', () => {
  it('validates prebook_cutoff_days bounds in trackingSchema', () => {
    const valid = trackingSchema.safeParse({
      product: '12',
      sowing_date: '2026-03-01',
      expected_harvest_date: '2026-05-01',
      expected_quantity: '100',
      organic: true,
      prebook_cutoff_days: '5',
      notes: '',
    });
    expect(valid.success).toBe(true);

    const invalid = trackingSchema.safeParse({
      product: '12',
      sowing_date: '2026-03-01',
      expected_harvest_date: '2026-05-01',
      expected_quantity: '100',
      organic: true,
      prebook_cutoff_days: '90',
      notes: '',
    });
    expect(invalid.success).toBe(false);
  });

  it('displays Expected harvest ETA and pre-booking closed cutoff banner on ProductPurchasePanel', () => {
    render(
      <MemoryRouter>
        <ProductPurchasePanel
          product={cutoffProduct}
          growthDetails={null}
          user={{
            id: 5,
            user_type: 'buyer',
            username: 'buyer_u',
            email: 'b@t.com',
            first_name: 'B',
            last_name: 'U',
            full_name: 'B U',
            gender: '',
            phone_number: '',
            address: '',
            profile_picture: null,
            is_verified: true,
            created_at: '',
          }}
          formattedPrice="₹70"
          avgRating={null}
          reviewsCount={0}
          quantity={1}
          onDecreaseQuantity={vi.fn()}
          onIncreaseQuantity={vi.fn()}
          isFollowing={false}
          onAddToCart={vi.fn()}
          onOpenReservation={vi.fn()}
          onOpenWaitlist={vi.fn()}
          onToggleFollow={vi.fn()}
          onMessageFarmer={vi.fn()}
          onNavigateLogin={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Expected harvest ETA:/i)).toBeInTheDocument();
    expect(screen.getByText(/Pre-booking closed on/i)).toBeInTheDocument();
    const closedBtn = screen.getByRole('button', { name: /Pre-booking Closed/i });
    expect(closedBtn).toBeDisabled();
  });
});
