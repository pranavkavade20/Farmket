import api from '@/lib/api';
import type { Product, ProductFilters, PaginatedResponse, Category, Review, ProductImage } from '@/types';

export const productService = {
  /** GET /api/products/products/ with optional filters */
  getProducts: async (filters?: ProductFilters): Promise<PaginatedResponse<Product>> => {
    const response = await api.get<PaginatedResponse<Product>>('/products/products/', {
      params: filters,
    });
    return response.data;
  },

  /** GET /api/products/products/{slug}/ */
  getProduct: async (slug: string): Promise<Product> => {
    const response = await api.get<Product>(`/products/products/${slug}/`);
    return response.data;
  },

  /** GET /api/products/products/featured/ */
  getFeaturedProducts: async (): Promise<Product[]> => {
    const response = await api.get<Product[]>('/products/products/featured/');
    return response.data;
  },

  /** GET /api/products/categories/ */
  getCategories: async (): Promise<Category[]> => {
    const response = await api.get<PaginatedResponse<Category>>('/products/categories/');
    return response.data.results;
  },

  /** POST /api/products/products/ — multipart for image upload */
  createProduct: async (data: FormData): Promise<Product> => {
    const response = await api.post<Product>('/products/products/', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  /** PATCH /api/products/products/{slug}/ */
  updateProduct: async (slug: string, data: Partial<Product> | FormData): Promise<Product> => {
    const isFormData = data instanceof FormData;
    const response = await api.patch<Product>(`/products/products/${slug}/`, data, {
      ...(isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {}),
    });
    return response.data;
  },

  /** DELETE /api/products/products/{slug}/ */
  deleteProduct: async (slug: string): Promise<void> => {
    await api.delete(`/products/products/${slug}/`);
  },

  /** POST /api/products/products/{slug}/images/ — upload additional image */
  uploadProductImage: async (slug: string, data: FormData): Promise<ProductImage> => {
    const response = await api.post<ProductImage>(`/products/products/${slug}/images/`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  /** DELETE /api/products/products/{slug}/images/{id}/ */
  deleteProductImage: async (slug: string, imageId: number): Promise<void> => {
    await api.delete(`/products/products/${slug}/images/${imageId}/`);
  },

  /** POST /api/products/products/{slug}/reviews/ */
  createReview: async (slug: string, data: { rating: number; comment: string }): Promise<Review> => {
    const response = await api.post<Review>(`/products/products/${slug}/reviews/`, data);
    return response.data;
  },

  getUpcomingHarvests: async (): Promise<Product[]> => {
    const response = await api.get<Product[]>('/products/products/upcoming-harvests/');
    return response.data;
  },

  followProduct: async (slug: string): Promise<void> => {
    await api.post(`/products/products/${slug}/follow/`);
  },

  unfollowProduct: async (slug: string): Promise<void> => {
    await api.post(`/products/products/${slug}/unfollow/`);
  },

  reserveProduct: async (slug: string, quantity: number, expected_delivery_date?: string): Promise<unknown> => {
    const response = await api.post(`/products/products/${slug}/reserve/`, {
      quantity,
      expected_delivery_date,
    });
    return response.data;
  },

  waitlistProduct: async (slug: string, quantity: number): Promise<unknown> => {
    const response = await api.post(`/products/products/${slug}/waitlist/`, {
      quantity,
    });
    return response.data;
  },

  saveProduct: async (slug: string): Promise<{ saved: boolean; already_saved?: boolean; slug: string }> => {
    const response = await api.post<{ saved: boolean; already_saved?: boolean; slug: string }>(
      `/products/products/${slug}/save/`
    );
    return response.data;
  },

  unsaveProduct: async (slug: string): Promise<{ saved: boolean; slug: string }> => {
    const response = await api.delete<{ saved: boolean; slug: string }>(
      `/products/products/${slug}/save/`
    );
    return response.data;
  },

  getSavedProducts: async (page = 1): Promise<PaginatedResponse<Product>> => {
    const response = await api.get<PaginatedResponse<Product>>('/products/products/saved/', {
      params: { page },
    });
    return response.data;
  },

  quickRestock: async (
    slug: string,
    payload: {
      add_quantity?: number;
      set_quantity?: number;
      harvest_lot_code?: string;
      harvest_grade?: '' | 'grade_a' | 'grade_b' | 'heirloom';
      shelf_life_days?: number | null;
      low_stock_threshold?: number;
      storage_tip?: string;
      harvest_date?: string | null;
      is_available?: boolean;
      reason?: string;
    }
  ): Promise<Product & { last_adjustment?: unknown }> => {
    const response = await api.post<Product & { last_adjustment?: unknown }>(
      `/products/products/${slug}/quick-restock/`,
      payload
    );
    return response.data;
  },

  duplicateProduct: async (
    slug: string,
    payload?: { name?: string; stock_quantity?: number; is_available?: boolean; harvest_lot_code?: string }
  ): Promise<Product> => {
    const response = await api.post<Product>(`/products/products/${slug}/duplicate/`, payload ?? {});
    return response.data;
  },

  getInventoryHistory: async (slug: string): Promise<Array<{
    id: number;
    actor_username?: string | null;
    delta: number;
    previous_stock: number;
    new_stock: number;
    reason: string;
    lot_code: string;
    created_at: string;
  }>> => {
    const response = await api.get(`/products/products/${slug}/inventory-history/`);
    return Array.isArray(response.data) ? response.data : (response.data?.results ?? []);
  },

  getMandiComparison: async (slug: string): Promise<{
    comparable: boolean;
    product_id: number;
    product_slug: string;
    product_price: string;
    unit: string;
    reason?: string;
    primary_benchmark?: {
      id: number;
      commodity_name: string;
      market_name: string;
      state: string;
      unit: string;
      min_price: string;
      modal_price: string;
      max_price: string;
      reference_date: string;
      source_label: string;
    };
    delta_amount?: string;
    delta_percent?: number;
    price_position?: 'below_mandi' | 'above_mandi' | 'at_mandi';
    source_label?: string;
    reference_date?: string;
  }> => {
    const response = await api.get(`/products/products/${slug}/mandi-comparison/`);
    return response.data;
  },
};
