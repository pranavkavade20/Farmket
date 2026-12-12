import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Order, Product } from '@/types';
import type { FarmerProfileData } from '@/features/farmer/services/farmerService';

const mockSaveProduct = vi.fn();
const mockUnsaveProduct = vi.fn();
const mockGetSavedProducts = vi.fn();
const mockGetSavedFarmers = vi.fn();
const mockUnsaveFarmer = vi.fn();
const mockGetOrder = vi.fn();
const mockReorderOrder = vi.fn();
const mockRefreshCart = vi.fn();
const mockAddToCart = vi.fn();
const mockNavigate = vi.fn();

let mockUser: { id: number; user_type: 'buyer' | 'farmer' | 'admin'; username: string; email: string } | null = {
  id: 21,
  user_type: 'buyer',
  username: 'buyer_demo',
  email: 'buyer@farmket.test',
};

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock('@/features/buyer', () => ({
  useCart: () => ({
    cart: { id: 1, buyer: 21, created_at: '', items: [], total_price: 0 },
    addToCart: mockAddToCart,
    updateQuantity: vi.fn(),
    refreshCart: mockRefreshCart,
  }),
}));

vi.mock('@/features/products/services/productService', () => ({
  productService: {
    saveProduct: (...args: unknown[]) => mockSaveProduct(...args),
    unsaveProduct: (...args: unknown[]) => mockUnsaveProduct(...args),
    getSavedProducts: (...args: unknown[]) => mockGetSavedProducts(...args),
  },
}));

vi.mock('@/features/products', () => ({
  ProductCard: ({
    product,
    onSaveChange,
  }: {
    product: Product;
    onSaveChange?: (p: Product, nextSaved: boolean) => void;
  }) => (
    <div data-testid={`saved-card-${product.id}`}>
      <span>{product.name}</span>
      <button
        type="button"
        onClick={async () => {
          await mockUnsaveProduct(product.slug);
          onSaveChange?.(product, false);
        }}
      >
        Unsave {product.name}
      </button>
    </div>
  ),
  productService: {
    saveProduct: (...args: unknown[]) => mockSaveProduct(...args),
    unsaveProduct: (...args: unknown[]) => mockUnsaveProduct(...args),
    getSavedProducts: (...args: unknown[]) => mockGetSavedProducts(...args),
  },
}));

vi.mock('@/features/farmer/services/farmerService', () => ({
  farmerService: {
    getSavedFarmers: (...args: unknown[]) => mockGetSavedFarmers(...args),
    unsaveFarmer: (...args: unknown[]) => mockUnsaveFarmer(...args),
  },
}));

vi.mock('@/features/orders', () => ({
  orderService: {
    getOrder: (...args: unknown[]) => mockGetOrder(...args),
    reorderOrder: (...args: unknown[]) => mockReorderOrder(...args),
  },
  PaymentGatewayModal: () => null,
}));

vi.mock('@/features/chat/services/chatService', () => ({
  chatService: { getOrCreateConversation: vi.fn() },
}));

import { ProductCard as RealProductCard } from '@/features/products/components/ProductCard';
import SavedItems from '@/features/buyer/pages/SavedItems';
import OrderDetail from '@/features/orders/pages/OrderDetail';

const sampleProduct: Product = {
  id: 101,
  farmer: 7,
  farmer_name: 'Sahyadri Farmer',
  farm_name: 'Sahyadri Greens',
  farm_location: 'Nashik',
  is_farmer_verified: true,
  is_saved: false,
  category: 1,
  category_name: 'Vegetables',
  name: 'Heirloom Tomatoes',
  slug: 'heirloom-tomatoes',
  description: 'Vine-ripened produce',
  price: '80.00',
  unit: 'kg',
  stock_quantity: 20,
  minimum_order: 1,
  is_organic: true,
  harvest_date: null,
  is_available: true,
  in_stock: true,
  views: 15,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
  images: [],
  reviews: [],
  market_state: 'AVAILABLE_NOW',
  crop_stage: null,
  progress_percentage: 0,
  harvest_countdown: 0,
  reservation_count: 0,
  reserved_quantity: 0,
  available_quantity: 0,
  is_prebookable: false,
  is_following: false,
  active_crop_growth_id: null,
};

const sampleFarm: FarmerProfileData = {
  id: 12,
  user: {
    id: 7,
    username: 'sahyadri',
    email: 'farm@farmket.test',
    first_name: 'Rahul',
    last_name: 'Patil',
    full_name: 'Rahul Patil',
    gender: 'male',
    user_type: 'farmer',
    is_verified: true,
    is_farmer_verified: true,
    created_at: '2026-01-01T00:00:00Z',
  },
  farm_name: 'Sahyadri Greens',
  farm_size: '5.00',
  location: 'Nashik',
  organic_certified: true,
  description: 'Fresh organic farm',
  rating: '4.8',
  total_sales: 42,
  is_farmer_verified: true,
  is_saved: true,
};

describe('Web P7-BUY-01 Discovery, Saved Items & Safe Reorder UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = {
      id: 21,
      user_type: 'buyer',
      username: 'buyer_demo',
      email: 'buyer@farmket.test',
    };
    mockSaveProduct.mockResolvedValue({ saved: true, slug: 'heirloom-tomatoes' });
    mockUnsaveProduct.mockResolvedValue({ saved: false, slug: 'heirloom-tomatoes' });
    mockUnsaveFarmer.mockResolvedValue({ saved: false });
    mockRefreshCart.mockResolvedValue(undefined);
  });

  it('toggles saved produce state on ProductCard for Buyer', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RealProductCard product={sampleProduct} />
      </MemoryRouter>
    );

    const saveBtn = screen.getByRole('button', { name: /Save Heirloom Tomatoes/i });
    await user.click(saveBtn);

    await waitFor(() => expect(mockSaveProduct).toHaveBeenCalledWith('heirloom-tomatoes'));
    expect(screen.getByRole('button', { name: /Unsave Heirloom Tomatoes/i })).toBeInTheDocument();
  });

  it('renders Buyer Saved Farms & Produce page with tabs, unsave, and empty state', async () => {
    const user = userEvent.setup();
    mockGetSavedProducts.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [{ ...sampleProduct, is_saved: true }],
    });
    mockGetSavedFarmers.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [sampleFarm],
    });

    render(
      <MemoryRouter>
        <SavedItems />
      </MemoryRouter>
    );

    await screen.findByText('Heirloom Tomatoes');
    await user.click(screen.getByRole('button', { name: /Unsave Heirloom Tomatoes/i }));

    await waitFor(() => expect(mockUnsaveProduct).toHaveBeenCalledWith('heirloom-tomatoes'));
    await screen.findByText(/No saved produce yet/i);

    await user.click(screen.getByRole('tab', { name: /Saved Farms/i }));
    await screen.findByText('Sahyadri Greens');
    await user.click(screen.getByRole('button', { name: /Remove/i }));
    await waitFor(() => expect(mockUnsaveFarmer).toHaveBeenCalledWith(12));
  });

  it('reorders an order safely into cart and displays price/stock updates before checkout', async () => {
    const user = userEvent.setup();
    const order: Order = {
      id: 88,
      buyer: 21,
      order_number: 'ORD-REORDER88',
      status: 'delivered',
      payment_method: 'cod',
      payment_status: 'paid',
      total_amount: '160.00',
      delivery_address: 'Pune 411001',
      notes: '',
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-02T10:00:00Z',
      items: [
        {
          id: 501,
          order: 88,
          product: 101,
          product_name: 'Heirloom Tomatoes',
          farmer: 7,
          quantity: 2,
          price: '80.00',
          price_at_purchase: '80.00',
          status: 'delivered',
          subtotal: 160,
          status_history: [],
        },
      ],
    };
    mockGetOrder.mockResolvedValue(order);
    mockReorderOrder.mockResolvedValue({
      status: 'partial_reorder',
      message: 'Added 1 item(s) to your cart. Please review updated prices.',
      order_id: 88,
      order_number: 'ORD-REORDER88',
      added_count: 1,
      skipped_count: 1,
      added_items: [
        {
          product_id: 101,
          slug: 'heirloom-tomatoes',
          product_name: 'Heirloom Tomatoes',
          unit: 'kg',
          requested_quantity: 2,
          added_quantity: 2,
          final_cart_quantity: 2,
          previous_price: '80.00',
          current_price: '95.00',
          price_changed: true,
          quantity_adjusted: false,
          is_prebooking: false,
        },
      ],
      adjusted_items: [],
      skipped_items: [
        {
          product_id: 102,
          product_name: 'Seasonal Peas',
          requested_quantity: 1,
          reason_code: 'out_of_stock',
          reason: 'Currently out of stock.',
        },
      ],
      cart: { id: 1, buyer: 21, created_at: '', items: [], total_price: 190 },
    });

    render(
      <MemoryRouter initialEntries={['/dashboard/orders/88']}>
        <Routes>
          <Route path="/dashboard/orders/:id" element={<OrderDetail />} />
        </Routes>
      </MemoryRouter>
    );

    const reorderBtn = await screen.findByRole('button', { name: /Reorder Items/i });
    await user.click(reorderBtn);

    await waitFor(() => expect(mockReorderOrder).toHaveBeenCalledWith(88));
    await waitFor(() => expect(mockRefreshCart).toHaveBeenCalledTimes(1));
    await screen.findByText(/Added with Availability or Price Updates/i);
    expect(screen.getByText(/Price updated:/i)).toBeInTheDocument();
    expect(screen.getByText(/Currently out of stock/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Review Cart & Checkout/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/cart');
  });

  it('hides save controls for farmers, displays annotated ratings, and keeps cart CTA when already_in_cart', async () => {
    const user = userEvent.setup();
    mockUser = {
      id: 7,
      user_type: 'farmer',
      username: 'farmer_demo',
      email: 'farmer@farmket.test',
    };

    const ratedProd: Product = {
      ...sampleProduct,
      reviews: [],
      average_rating: 4.7,
      reviews_count: 14,
    };
    const { unmount } = render(
      <MemoryRouter>
        <RealProductCard product={ratedProd} />
      </MemoryRouter>
    );
    expect(screen.queryByRole('button', { name: /Save Heirloom Tomatoes/i })).toBeNull();
    expect(screen.getByText('4.7')).toBeInTheDocument();
    expect(screen.getByText('(14)')).toBeInTheDocument();
    unmount();

    mockUser = {
      id: 21,
      user_type: 'buyer',
      username: 'buyer_demo',
      email: 'buyer@farmket.test',
    };
    const order: Order = {
      id: 89,
      buyer: 21,
      order_number: 'ORD-REORDER89',
      status: 'delivered',
      payment_method: 'cod',
      payment_status: 'paid',
      total_amount: '160.00',
      delivery_address: 'Pune 411001',
      notes: '',
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-02T10:00:00Z',
      items: [
        {
          id: 502,
          order: 89,
          product: 101,
          product_name: 'Heirloom Tomatoes',
          farmer: 7,
          quantity: 2,
          price: '80.00',
          price_at_purchase: '80.00',
          status: 'delivered',
          subtotal: 160,
          status_history: [],
        },
      ],
    };
    mockGetOrder.mockResolvedValue(order);
    mockReorderOrder.mockResolvedValue({
      status: 'unavailable',
      message: 'Items are already in your cart.',
      order_id: 89,
      order_number: 'ORD-REORDER89',
      added_count: 0,
      skipped_count: 1,
      added_items: [],
      adjusted_items: [],
      skipped_items: [
        {
          product_id: 101,
          product_name: 'Heirloom Tomatoes',
          requested_quantity: 2,
          reason_code: 'already_in_cart',
          reason: 'Already in your cart (2 kg).',
        },
      ],
      cart: { id: 1, buyer: 21, created_at: '', items: [], total_price: 160 },
    });

    render(
      <MemoryRouter initialEntries={['/dashboard/orders/89']}>
        <Routes>
          <Route path="/dashboard/orders/:id" element={<OrderDetail />} />
        </Routes>
      </MemoryRouter>
    );

    const reorderBtn = await screen.findByRole('button', { name: /Reorder Items/i });
    await user.click(reorderBtn);
    await waitFor(() => expect(mockReorderOrder).toHaveBeenCalledWith(89));
    await screen.findByText(/Already in your cart \(2 kg\)/i);
    expect(screen.getByRole('button', { name: /Review Cart & Checkout/i })).toBeInTheDocument();
  });
});
