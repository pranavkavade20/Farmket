import { apiClient } from './client';
import { resolveMediaUrl } from './config';

export interface ProductImage {
  id: number;
  image: string;
  is_primary: boolean;
  uploaded_at?: string;
}

export interface Review {
  id: number;
  buyer: number;
  buyer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  product_count?: number;
}

export type ProductUnit = 'kg' | 'g' | 'l' | 'unit' | 'dozen';

export interface Product {
  id: number;
  farmer: number | { id: number; first_name?: string; last_name?: string; farm_name?: string };
  farmer_name: string;
  farm_name?: string;
  farm_location?: string;
  is_farmer_verified?: boolean;
  is_saved?: boolean;
  distance_km?: number | null;
  category: number | Category | null;
  category_name?: string;
  name: string;
  slug: string;
  description: string;
  price: string | number;
  unit: string;
  stock_quantity: number;
  minimum_order?: number;
  is_organic: boolean;
  harvest_date?: string | null;
  harvest_grade?: '' | 'grade_a' | 'grade_b' | 'heirloom';
  shelf_life_days?: number | null;
  low_stock_threshold?: number;
  storage_tip?: string;
  harvest_lot_code?: string;
  is_low_stock?: boolean;
  is_available: boolean;
  views?: number;
  created_at?: string;
  updated_at?: string;
  images: ProductImage[];
  reviews: Review[];
  in_stock: boolean;
  market_state?: 'AVAILABLE_NOW' | 'READY_FOR_PREBOOKING' | 'READY_TO_HARVEST' | 'LOW_STOCK' | 'SOLD_OUT' | 'GROWING' | string;
  crop_stage?: 'PLANTED' | 'GROWING' | 'NEAR_HARVEST' | 'HARVESTED' | null;
  progress_percentage?: number;
  harvest_countdown?: number;
  reservation_count?: number;
  reserved_quantity?: number;
  available_quantity?: number;
  is_prebookable?: boolean;
  prebook_cutoff_days?: number;
  prebook_closes_on?: string | null;
  is_prebook_cutoff_reached?: boolean;
  expected_harvest_date?: string | null;
  is_following?: boolean;
  active_crop_growth_id?: number | null;
  average_rating?: number;
  reviews_count?: number;
}

export interface ProductsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Product[];
}

export interface FetchProductsParams {
  pageParam?: string;
  page?: number;
  search?: string;
  location?: string;
  lat?: number;
  lng?: number;
  radius_km?: number;
  category__slug?: string;
  is_organic?: boolean;
  is_available?: boolean;
  prebookable?: boolean;
  availability?: 'in_stock' | 'prebook';
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  verified_farmer?: boolean;
  ordering?: string;
  limit?: number;
  farmer?: number;
}

export interface ProductMutationPayload {
  category?: number | null;
  name: string;
  description: string;
  price: number | string;
  unit: ProductUnit | string;
  stock_quantity: number;
  minimum_order?: number;
  is_organic?: boolean;
  harvest_date?: string | null;
  harvest_grade?: '' | 'grade_a' | 'grade_b' | 'heirloom';
  shelf_life_days?: number | null;
  low_stock_threshold?: number;
  storage_tip?: string;
  harvest_lot_code?: string;
  is_available?: boolean;
}

export interface InventoryAdjustment {
  id: number;
  product: number;
  actor_username?: string | null;
  delta: number;
  previous_stock: number;
  new_stock: number;
  reason: string;
  lot_code: string;
  created_at: string;
}

const normalizeProductMedia = (product: Product): Product => {
  if (product.images && Array.isArray(product.images)) {
    product.images = product.images.map((img) => ({
      ...img,
      image: resolveMediaUrl(img.image) || img.image,
    }));
  }
  return product;
};

export const getProductRatingSummary = (product: Product): { rating: number | null; count: number } => {
  if (product.reviews && product.reviews.length > 0) {
    const sum = product.reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return {
      rating: Number((sum / product.reviews.length).toFixed(1)),
      count: product.reviews.length,
    };
  }
  if (typeof product.average_rating === 'number' && product.reviews_count) {
    return { rating: product.average_rating, count: product.reviews_count };
  }
  return { rating: null, count: 0 };
};

export const fetchProducts = async (params: FetchProductsParams = {}): Promise<ProductsResponse> => {
  const {
    pageParam = 'products/products/',
    page,
    search,
    location,
    lat,
    lng,
    radius_km,
    category__slug,
    is_organic,
    is_available,
    prebookable,
    ordering,
    limit,
    farmer,
  } = params;

  let url = pageParam;
  if (url.startsWith('http')) {
    const parsed = new URL(url);
    url = (parsed.pathname + parsed.search).replace(/^\/?api\//, '');
  } else if (url.startsWith('/api/')) {
    url = url.replace(/^\/?api\//, '');
  }

  const queryParams: string[] = [];

  if (page && !url.includes('page=')) {
    queryParams.push(`page=${page}`);
  }
  if (search && !url.includes('search=')) {
    queryParams.push(`search=${encodeURIComponent(search.trim())}`);
  }
  if (location && !url.includes('location=')) {
    queryParams.push(`location=${encodeURIComponent(location.trim())}`);
  }
  if (typeof lat === 'number' && typeof lng === 'number' && !url.includes('lat=')) {
    queryParams.push(`lat=${lat}&lng=${lng}`);
    if (typeof radius_km === 'number' && radius_km > 0 && !url.includes('radius_km=')) {
      queryParams.push(`radius_km=${radius_km}`);
    }
  }
  if (category__slug && !url.includes('category__slug=')) {
    queryParams.push(`category__slug=${encodeURIComponent(category__slug)}`);
  }
  if (is_organic && !url.includes('is_organic=')) {
    queryParams.push('is_organic=true');
  }
  if (typeof is_available === 'boolean' && !url.includes('is_available=')) {
    queryParams.push(`is_available=${is_available}`);
  }
  if (prebookable && !url.includes('prebookable=')) {
    queryParams.push('prebookable=true');
  }
  if (params.availability && !url.includes('availability=')) {
    queryParams.push(`availability=${encodeURIComponent(params.availability)}`);
  }
  if (typeof params.min_price === 'number' && !url.includes('min_price=')) {
    queryParams.push(`min_price=${params.min_price}`);
  }
  if (typeof params.max_price === 'number' && !url.includes('max_price=')) {
    queryParams.push(`max_price=${params.max_price}`);
  }
  if (typeof params.min_rating === 'number' && !url.includes('min_rating=')) {
    queryParams.push(`min_rating=${params.min_rating}`);
  }
  if (params.verified_farmer && !url.includes('verified_farmer=')) {
    queryParams.push('verified_farmer=true');
  }
  if (ordering && !url.includes('ordering=')) {
    queryParams.push(`ordering=${encodeURIComponent(ordering)}`);
  }
  if (limit && !url.includes('limit=')) {
    queryParams.push(`limit=${limit}`);
  }
  if (farmer && !url.includes('farmer=')) {
    queryParams.push(`farmer=${farmer}`);
  }

  if (queryParams.length > 0) {
    url += (url.includes('?') ? '&' : '?') + queryParams.join('&');
  }

  const response = await apiClient.get<ProductsResponse | Product[]>(url);
  if (Array.isArray(response.data)) {
    return {
      count: response.data.length,
      next: null,
      previous: null,
      results: response.data.map(normalizeProductMedia),
    };
  }

  return {
    ...response.data,
    results: (response.data.results || []).map(normalizeProductMedia),
  };
};

export const fetchProductDetail = async (idOrSlug: number | string): Promise<Product> => {
  const response = await apiClient.get<Product>(`products/products/${idOrSlug}/`);
  return normalizeProductMedia(response.data);
};

export const fetchFeaturedProducts = async (): Promise<Product[]> => {
  const response = await apiClient.get<Product[]>('products/products/featured/');
  return (response.data || []).map(normalizeProductMedia);
};

export const fetchUpcomingHarvests = async (): Promise<Product[]> => {
  const response = await apiClient.get<Product[]>('products/products/upcoming-harvests/');
  return (response.data || []).map(normalizeProductMedia);
};

export const fetchCategories = async (): Promise<Category[]> => {
  const response = await apiClient.get<Category[] | { results: Category[] }>('products/categories/');
  const rawList = Array.isArray(response.data) ? response.data : (response.data.results || []);
  return rawList.map((cat) => ({
    ...cat,
    image: resolveMediaUrl(cat.image) || undefined,
  }));
};

export const createProduct = async (payload: ProductMutationPayload): Promise<Product> => {
  const response = await apiClient.post<Product>('products/products/', payload);
  return normalizeProductMedia(response.data);
};

export const updateProduct = async (
  slugOrId: string | number,
  payload: Partial<ProductMutationPayload>
): Promise<Product> => {
  const response = await apiClient.patch<Product>(`products/products/${slugOrId}/`, payload);
  return normalizeProductMedia(response.data);
};

export const deleteProduct = async (slugOrId: string | number): Promise<void> => {
  await apiClient.delete(`products/products/${slugOrId}/`);
};

export const uploadProductImage = async (
  slug: string,
  file: { uri: string; name?: string; type?: string },
  isPrimary = true
): Promise<ProductImage> => {
  const formData = new FormData();
  formData.append('image', {
    uri: file.uri,
    name: file.name || 'produce.jpg',
    type: file.type || 'image/jpeg',
  } as unknown as Blob);
  formData.append('is_primary', String(isPrimary));

  const response = await apiClient.post<ProductImage>(
    `products/products/${slug}/images/`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return {
    ...response.data,
    image: resolveMediaUrl(response.data.image) || response.data.image,
  };
};

export const deleteProductImage = async (slug: string, imageId: number): Promise<void> => {
  await apiClient.delete(`products/products/${slug}/images/${imageId}/`);
};

export const createProductReview = async (
  slug: string,
  payload: { rating: number; comment: string }
): Promise<Review> => {
  const response = await apiClient.post<Review>(`products/products/${slug}/reviews/`, payload);
  return response.data;
};

export const followProduct = async (slug: string): Promise<void> => {
  await apiClient.post(`products/products/${slug}/follow/`);
};

export const unfollowProduct = async (slug: string): Promise<void> => {
  await apiClient.post(`products/products/${slug}/unfollow/`);
};

export const reserveProduct = async (
  slug: string,
  quantity: number,
  expectedDeliveryDate?: string
): Promise<unknown> => {
  const response = await apiClient.post(`products/products/${slug}/reserve/`, {
    quantity,
    expected_delivery_date: expectedDeliveryDate,
  });
  return response.data;
};

export const waitlistProduct = async (slug: string, quantity: number): Promise<void> => {
  await apiClient.post(`products/products/${slug}/waitlist/`, { quantity });
};

export const fetchFollowedProducts = async (): Promise<Product[]> => {
  const response = await apiClient.get<Product[]>('products/products/followed/');
  return (response.data || []).map(normalizeProductMedia);
};

export const saveProduct = async (
  slug: string
): Promise<{ saved: boolean; already_saved?: boolean; slug: string }> => {
  const response = await apiClient.post<{ saved: boolean; already_saved?: boolean; slug: string }>(
    `products/products/${slug}/save/`
  );
  return response.data;
};

export const unsaveProduct = async (slug: string): Promise<{ saved: boolean; slug: string }> => {
  const response = await apiClient.delete<{ saved: boolean; slug: string }>(
    `products/products/${slug}/save/`
  );
  return response.data;
};

export const fetchSavedProducts = async (page = 1): Promise<ProductsResponse> => {
  const response = await apiClient.get<ProductsResponse | Product[]>(
    `products/products/saved/?page=${page}`
  );
  if (Array.isArray(response.data)) {
    return {
      count: response.data.length,
      next: null,
      previous: null,
      results: response.data.map(normalizeProductMedia),
    };
  }
  return {
    ...response.data,
    results: (response.data.results || []).map(normalizeProductMedia),
  };
};

export interface QuickRestockPayload {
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

export const quickRestockProduct = async (
  slug: string,
  payload: QuickRestockPayload
): Promise<Product> => {
  const response = await apiClient.post<Product>(`products/products/${slug}/quick-restock/`, payload);
  return normalizeProductMedia(response.data);
};

export const duplicateProduct = async (
  slug: string,
  payload?: { name?: string; stock_quantity?: number; is_available?: boolean }
): Promise<Product> => {
  const response = await apiClient.post<Product>(`products/products/${slug}/duplicate/`, payload ?? {});
  return normalizeProductMedia(response.data);
};

export const fetchInventoryHistory = async (slug: string): Promise<InventoryAdjustment[]> => {
  const response = await apiClient.get<InventoryAdjustment[] | { results: InventoryAdjustment[] }>(
    `products/products/${slug}/inventory-history/`
  );
  return Array.isArray(response.data) ? response.data : (response.data?.results ?? []);
};

export interface MandiComparisonResult {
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
  delta_percent?: number;
  price_position?: 'below_mandi' | 'above_mandi' | 'at_mandi';
  source_label?: string;
  reference_date?: string;
}

export const fetchMandiComparison = async (slug: string): Promise<MandiComparisonResult> => {
  const response = await apiClient.get<MandiComparisonResult>(`products/products/${slug}/mandi-comparison/`);
  return response.data;
};
