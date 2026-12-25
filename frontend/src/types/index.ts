// ─── Auth ────────────────────────────────────────────────────────────────────

export type UserType = 'farmer' | 'buyer' | 'admin';

export type FarmerVerificationStatus = 'pending' | 'verified' | 'rejected';

/** Shape returned by GET /api/v1/accounts/me/ and embedded in auth responses */
export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  gender: 'male' | 'female' | 'others' | '';
  /** Django field is user_type (not role) */
  user_type: UserType;
  phone_number: string;
  address: string;
  profile_picture: string | null;
  /** Email verification status */
  is_verified: boolean;
  /** Admin-approved Farmket producer trust flag */
  is_farmer_verified?: boolean;
  preferred_language?: 'en' | 'hi' | 'mr';
  created_at: string;
}

export interface AuthResponse {
  user: User;
  token: string;
  refresh_token: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  password: string;
  confirm_password: string;
  user_type: UserType;
  phone_number?: string;
  gender?: User['gender'];
}

// ─── Products ─────────────────────────────────────────────────────────────────

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  image: string | null;
  is_active: boolean;
  product_count?: number;
}

export interface ProductImage {
  id: number;
  image: string;
  is_primary: boolean;
  uploaded_at: string;
}

export interface Review {
  id: number;
  buyer: number;
  buyer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface Product {
  id: number;
  farmer: number;
  farmer_name: string;
  farm_name?: string;
  farm_location?: string;
  is_farmer_verified?: boolean;
  is_saved?: boolean;
  average_rating?: number | null;
  reviews_count?: number;
  distance_km?: number | null;
  category: number | null;
  category_name: string;
  name: string;
  slug: string;
  description: string;
  price: string;          // Django DecimalField serialises as string
  unit: 'kg' | 'g' | 'l' | 'unit' | 'dozen';
  stock_quantity: number;
  minimum_order: number;
  is_organic: boolean;
  harvest_date: string | null;
  harvest_grade?: '' | 'grade_a' | 'grade_b' | 'heirloom';
  shelf_life_days?: number | null;
  low_stock_threshold?: number;
  storage_tip?: string;
  harvest_lot_code?: string;
  is_low_stock?: boolean;
  is_available: boolean;
  in_stock: boolean;
  views: number;
  created_at: string;
  updated_at: string;
  images: ProductImage[];
  reviews: Review[];
  // Market State & Prebooking fields
  market_state: 'UPCOMING' | 'GROWING' | 'READY_FOR_PREBOOKING' | 'READY_TO_HARVEST' | 'AVAILABLE_NOW' | 'LOW_STOCK' | 'SOLD_OUT';
  stage?: string | null;
  progress?: number;
  crop_stage: string | null;
  progress_percentage: number;
  harvest_countdown: number;
  reservation_count: number;
  reserved_quantity: number;
  available_quantity: number;
  is_prebookable: boolean;
  prebook_cutoff_days?: number;
  prebook_closes_on?: string | null;
  is_prebook_cutoff_reached?: boolean;
  expected_harvest_date?: string | null;
  is_following: boolean;
  active_crop_growth_id: number | null;
}

export interface ProductFilters {
  category__slug?: string;
  is_organic?: boolean;
  is_available?: boolean;
  prebookable?: boolean;
  availability?: 'in_stock' | 'prebook';
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  verified_farmer?: boolean;
  search?: string;
  location?: string;
  lat?: number;
  lng?: number;
  radius_km?: number;
  ordering?: 'price' | '-price' | 'created_at' | '-created_at' | 'views' | '-views' | 'distance' | '-distance' | 'rating' | '-rating';
  page?: number;
  farmer?: number;
}

// ─── Orders ───────────────────────────────────────────────────────────────────

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface BuyerDetails {
  id: number;
  username: string;
  full_name: string;
  email: string;
  phone_number?: string;
  profile_picture?: string | null;
  address?: string;
  company_name?: string | null;
}

export interface OrderStatusHistoryItem {
  id: number;
  previous_status: string;
  new_status: string;
  timestamp: string;
  updated_by?: number | null;
  updated_by_name?: string;
}

export interface OrderItemCropGrowth {
  id: number;
  current_stage: string;
  expected_harvest_date?: string | null;
  sow_date?: string | null;
}

export interface OrderItemShipmentEvent {
  id: number;
  event_type: 'status_changed' | 'dispatch_info_updated' | 'in_transit_note' | 'delivered_confirmed' | 'cancelled' | string;
  status_snapshot: string;
  courier_name: string;
  tracking_number: string;
  tracking_url: string;
  note: string;
  updated_by?: number | null;
  updated_by_name?: string;
  created_at: string;
}

export interface DeliverySlotSummary {
  slot_id: number | null;
  slot_date: string;
  window_code: 'morning' | 'afternoon' | 'evening' | 'custom' | string;
  label: string;
  start_time: string;
  end_time: string;
  timezone: string;
  released: boolean;
}

export interface OrderItem {
  id: number;
  order?: number;
  product: number;
  product_name: string;
  product_details?: Partial<Product>;
  farmer?: number;
  quantity: number;
  price: string;
  price_at_purchase: string; // alias for price, returned by backend serializer
  status: string;
  subtotal: number;
  is_prebooking?: boolean;
  crop_growth?: number | null;
  crop_growth_details?: OrderItemCropGrowth | null;
  cod_collected?: boolean;
  cod_collected_at?: string | null;
  cod_collected_by?: number | null;
  courier_name?: string;
  tracking_number?: string;
  tracking_url?: string;
  shipment_notes?: string;
  estimated_delivery_at?: string | null;
  dispatched_at?: string | null;
  delivered_at?: string | null;
  status_history?: OrderStatusHistoryItem[];
  shipment_events?: OrderItemShipmentEvent[];
}

export type PaymentStatus =
  | 'unpaid'
  | 'legacy_unverified'
  | 'cod_pending'
  | 'pending_payment'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'partially_refunded'
  | 'refunded';

export interface PaymentTransaction {
  id: number;
  order: number;
  provider: 'sandbox' | 'razorpay' | 'cod' | string;
  payment_method: string;
  provider_order_id: string;
  provider_payment_id?: string | null;
  amount: string;
  currency: string;
  status: 'created' | 'authorized' | 'paid' | 'failed' | 'cancelled' | string;
  failure_reason?: string;
  created_at: string;
  updated_at: string;
}

export interface RefundRecord {
  id: number;
  order: number;
  order_item?: number | null;
  provider_refund_id?: string | null;
  amount: string;
  reason?: string;
  status: 'pending' | 'processed' | 'failed' | string;
  failure_reason?: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceRecord {
  id: number;
  order: number;
  order_number: string;
  invoice_number: string;
  subtotal: string;
  tax_amount: string;
  total_amount: string;
  payment_method_snapshot: string;
  payment_status_snapshot: string;
  issued_at: string;
}

export interface PaymentSession {
  provider: 'sandbox' | 'razorpay' | string;
  transaction_id: number;
  order_id: number;
  order_number: string;
  provider_order_id: string;
  amount: string;
  amount_paise: number;
  currency: string;
  key_id: string;
  sandbox_mode: boolean;
  hosted_checkout_url: string;
  hosted_checkout_token: string;
}

export interface Order {
  id: number;
  order_number?: string;
  buyer: number;
  buyer_details?: BuyerDetails | null;
  items: OrderItem[];
  status: OrderStatus;
  total_amount: string;
  delivery_address: string;
  delivery_slot?: number | null;
  delivery_slot_summary?: DeliverySlotSummary | null;
  delivery_slot_date?: string | null;
  delivery_slot_window_code?: string;
  delivery_slot_label?: string;
  delivery_slot_start_time?: string | null;
  delivery_slot_end_time?: string | null;
  delivery_slot_released?: boolean;
  payment_method?: string;
  payment_status?: PaymentStatus;
  paid_at?: string | null;
  cod_collected_at?: string | null;
  cod_collected_by?: number | null;
  refunded_amount?: string;
  invoice_number?: string | null;
  transactions?: PaymentTransaction[];
  refunds?: RefundRecord[];
  payment_session?: PaymentSession | null;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ─── API helpers ──────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ApiError {
  detail?: string;
  message?: string;
  [key: string]: string | string[] | undefined;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export interface DashboardStats {
  total_orders: number;
  pending_orders: number;
  total_revenue?: number;
  total_products?: number;
}


// ─── Social Feed ──────────────────────────────────────────────────────────────

export interface PostMedia {
  id: number;
  type: 'image' | 'video';
  file: string;
}

export interface Post {
  id: number;
  farmer: Partial<User>;
  title: string;
  description: string;
  location: string;
  visibility?: 'public' | 'followers' | 'private' | string;
  status?: 'active' | 'draft' | 'sold' | 'archived' | string;
  is_pinned: boolean;
  created_at: string;
  hashtags: string[];
  media: PostMedia[];
  product?: Product;
  is_liked: boolean;
  likes_count: number;
  is_saved: boolean;
  comments_count: number;
}
