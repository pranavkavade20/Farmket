import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Product } from '@/types';
import { QuickRestockModal } from '@/features/products/components/QuickRestockModal';
import { InventoryHistoryModal } from '@/features/products/components/InventoryHistoryModal';
import { isLowStockProduct } from '@/features/products/utils/inventoryHelpers';

const mockQuickRestock = vi.fn();
const mockGetInventoryHistory = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/features/products/services/productService', () => ({
  productService: {
    quickRestock: (...args: unknown[]) => mockQuickRestock(...args),
    getInventoryHistory: (...args: unknown[]) => mockGetInventoryHistory(...args),
  },
}));

const sampleProduct: Product = {
  id: 101,
  name: 'Heirloom Tomatoes',
  slug: 'heirloom-tomatoes',
  description: 'Vine ripened tomatoes.',
  price: '90.00',
  unit: 'kg',
  stock_quantity: 4,
  minimum_order: 1,
  category: 1,
  category_name: 'Vegetables',
  farmer: 7,
  farmer_name: 'Anil Patil',
  is_organic: true,
  is_available: true,
  in_stock: true,
  harvest_date: '2026-04-10',
  harvest_grade: 'heirloom',
  shelf_life_days: 5,
  low_stock_threshold: 6,
  storage_tip: 'Keep refrigerated below 8C.',
  harvest_lot_code: 'LOT-2026-H1',
  is_low_stock: true,
  images: [],
  reviews: [],
  views: 20,
  created_at: '2026-04-01T08:00:00Z',
  updated_at: '2026-04-01T08:00:00Z',
  market_state: 'LOW_STOCK',
  crop_stage: null,
  progress_percentage: 0,
  harvest_countdown: 0,
  reserved_quantity: 0,
  available_quantity: 4,
  active_crop_growth_id: null,
  reservation_count: 0,
  is_prebookable: false,
  is_following: false,
};

describe('P7-FRM-01 Farmer Inventory & Lot Precision (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('respects custom low_stock_threshold helper and server is_low_stock flag', () => {
    expect(isLowStockProduct(sampleProduct)).toBe(true);
    expect(
      isLowStockProduct({
        ...sampleProduct,
        stock_quantity: 8,
        low_stock_threshold: 6,
        is_low_stock: undefined,
      })
    ).toBe(false);
  });

  it('submits quick restock with lot code and invokes onRestocked', async () => {
    const user = userEvent.setup();
    const updatedProduct = { ...sampleProduct, stock_quantity: 14, harvest_lot_code: 'LOT-2026-H2' };
    mockQuickRestock.mockResolvedValue(updatedProduct);
    const onClose = vi.fn();
    const onRestocked = vi.fn();

    render(
      <MemoryRouter>
        <QuickRestockModal
          product={sampleProduct}
          isOpen
          onClose={onClose}
          onRestocked={onRestocked}
        />
      </MemoryRouter>
    );

    const lotInput = screen.getByLabelText(/Harvest Lot Code/i);
    await user.clear(lotInput);
    await user.type(lotInput, 'LOT-2026-H2');
    await user.click(screen.getByRole('button', { name: /Apply Restock/i }));

    await waitFor(() => {
      expect(mockQuickRestock).toHaveBeenCalledWith(
        'heirloom-tomatoes',
        expect.objectContaining({
          add_quantity: 10,
          harvest_lot_code: 'LOT-2026-H2',
          reason: 'quick_restock',
        })
      );
      expect(onRestocked).toHaveBeenCalledWith(updatedProduct);
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('renders inventory adjustment audit trail entries in InventoryHistoryModal', async () => {
    mockGetInventoryHistory.mockResolvedValue([
      {
        id: 501,
        actor_username: 'anil_farm',
        delta: 15,
        previous_stock: 4,
        new_stock: 19,
        reason: 'quick_restock',
        lot_code: 'LOT-2026-H2',
        created_at: '2026-04-12T09:00:00Z',
      },
    ]);

    render(
      <MemoryRouter>
        <InventoryHistoryModal product={sampleProduct} isOpen onClose={vi.fn()} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Quick restock/i)).toBeInTheDocument();
      expect(screen.getByText(/Lot LOT-2026-H2/i)).toBeInTheDocument();
      expect(screen.getByText(/4 → 19 kg/i)).toBeInTheDocument();
    });
  });
});
