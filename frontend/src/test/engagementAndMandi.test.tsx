import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Product } from '@/types';
import { ProductPurchasePanel } from '@/features/products/components/ProductPurchasePanel';
import { MandiBenchmarksTab } from '@/features/admin/components/MandiBenchmarksTab';

const mockGetMandiComparison = vi.fn();
const mockListMandiBenchmarks = vi.fn();
const mockImportMandiCsv = vi.fn();

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/features/products/services/productService', () => ({
  productService: {
    getMandiComparison: (...args: unknown[]) => mockGetMandiComparison(...args),
  },
}));

vi.mock('@/features/admin/services/adminModerationService', () => ({
  adminModerationService: {
    listMandiBenchmarks: (...args: unknown[]) => mockListMandiBenchmarks(...args),
    createMandiBenchmark: vi.fn(),
    importMandiCsv: (...args: unknown[]) => mockImportMandiCsv(...args),
  },
}));

const tomatoProduct: Product = {
  id: 1,
  farmer: 2,
  farmer_name: 'Vikram',
  category: 1,
  category_name: 'Vegetables',
  name: 'Red Tomato',
  slug: 'red-tomato',
  description: 'Vine ripened tomatoes.',
  price: '36.00',
  unit: 'kg',
  stock_quantity: 20,
  minimum_order: 1,
  is_organic: true,
  harvest_date: null,
  is_available: true,
  in_stock: true,
  views: 15,
  created_at: '2026-04-01T00:00:00Z',
  updated_at: '2026-04-01T00:00:00Z',
  images: [],
  reviews: [],
  market_state: 'AVAILABLE_NOW',
  crop_stage: null,
  progress_percentage: 0,
  harvest_countdown: 0,
  reservation_count: 0,
  reserved_quantity: 0,
  available_quantity: 20,
  is_prebookable: false,
  is_following: false,
  active_crop_growth_id: null,
};

describe('P7-RET-01 & P7-MND-01 Engagement and Mandi Price Reference (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays local mandi reference comparison badge and source metadata on ProductPurchasePanel', async () => {
    mockGetMandiComparison.mockResolvedValue({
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

    render(
      <MemoryRouter>
        <ProductPurchasePanel
          product={tomatoProduct}
          growthDetails={null}
          user={{ id: 5, user_type: 'buyer', username: 'b', email: 'b@t.com', first_name: 'B', last_name: 'U', full_name: 'B U', gender: '', phone_number: '', address: '', profile_picture: null, is_verified: true, created_at: '' }}
          formattedPrice="₹36"
          avgRating="4.8"
          reviewsCount={4}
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

    await waitFor(() => {
      expect(screen.getByText(/vs\. Local Mandi Reference/i)).toBeInTheDocument();
      expect(screen.getByText(/10% below mandi modal/i)).toBeInTheDocument();
      expect(screen.getByText(/Pune Reference Benchmark/i)).toBeInTheDocument();
    });
  });

  it('supports Admin mandi benchmark listing and CSV import in MandiBenchmarksTab', async () => {
    const user = userEvent.setup();
    mockListMandiBenchmarks.mockResolvedValue([
      {
        id: 10,
        commodity_name: 'Red Tomato',
        market_name: 'Pune APMC',
        state: 'Maharashtra',
        unit: 'kg',
        min_price: '30.00',
        modal_price: '40.00',
        max_price: '48.00',
        reference_date: '2026-04-12',
        source_label: 'Reference Local Benchmark',
        is_active: true,
      },
    ]);
    mockImportMandiCsv.mockResolvedValue({ imported: 1, updated: 0, errors: [] });

    render(<MandiBenchmarksTab />);

    await waitFor(() => {
      expect(screen.getByText(/Pune APMC/i)).toBeInTheDocument();
    });

    const csvTextarea = screen.getByPlaceholderText(/commodity_name,market_name/i);
    await user.type(
      csvTextarea,
      'commodity_name,market_name,unit,min_price,modal_price,max_price,reference_date\nOnion,Lasalgaon,kg,20,25,30,2026-04-12'
    );
    await user.click(screen.getByRole('button', { name: /Import CSV Rows/i }));

    await waitFor(() => {
      expect(mockImportMandiCsv).toHaveBeenCalled();
    });
  });
});
