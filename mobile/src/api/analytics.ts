import { apiClient } from './client';

export interface FarmerAnalyticsKPIs {
  total_revenue: number;
  total_orders: number;
  pending_orders: number;
  total_products: number;
  active_products: number;
  total_views: number;
  avg_rating: number;
  total_reviews: number;
}

export interface RevenueTrendPoint {
  month: string;
  revenue: number;
}

export interface OrdersTrendPoint {
  month: string;
  orders: number;
}

export interface TopProductItem {
  name: string;
  views: number;
  price: number;
  stock_quantity: number;
  is_available: boolean;
}

export interface CategoryDistributionItem {
  name: string;
  value: number;
}

export interface RecentAnalyticsOrder {
  id: number;
  order_number: string;
  status: string;
  total_amount: number;
  created_at: string;
}

export interface FarmerAnalyticsData {
  kpis: FarmerAnalyticsKPIs;
  revenue_trend: RevenueTrendPoint[];
  orders_trend: OrdersTrendPoint[];
  top_products: TopProductItem[];
  category_distribution: CategoryDistributionItem[];
  recent_orders: RecentAnalyticsOrder[];
}

export interface BuyerAnalyticsData {
  kpis: {
    total_orders: number;
    pending_orders: number;
    total_spent: number;
  };
  spend_trend: { month: string; spent: number }[];
}

export const fetchFarmerAnalytics = async (): Promise<FarmerAnalyticsData> => {
  const response = await apiClient.get<FarmerAnalyticsData>('analytics/farmer/');
  return response.data;
};

export const fetchBuyerAnalytics = async (): Promise<BuyerAnalyticsData> => {
  const response = await apiClient.get<BuyerAnalyticsData>('analytics/buyer/');
  return response.data;
};

export interface FarmerDemandSignals {
  window_days: number;
  sufficient_data: boolean;
  summary: {
    units_ordered_30d: number;
    orders_30d: number;
    active_waitlist_buyers: number;
    active_waitlist_quantity: number;
    low_stock_with_demand_count: number;
  };
  waitlist_queues: {
    crop_growth_id: number;
    product_name: string;
    unit: string;
    expected_harvest_date: string | null;
    available_quantity: number;
    waiting_buyers: number;
    requested_quantity: number;
    capacity_shortfall: number;
  }[];
  restock_suggestions: {
    product_id: number;
    product_name: string;
    product_slug: string;
    unit: string;
    current_stock: number;
    low_stock_threshold: number;
    is_low_stock: boolean;
    units_ordered_30d: number;
    waitlist_buyers: number;
    suggested_restock_units: number;
    priority: 'high' | 'medium' | 'normal';
  }[];
  methodology_note: string;
}

export const fetchFarmerDemandSignals = async (): Promise<FarmerDemandSignals> => {
  const response = await apiClient.get<FarmerDemandSignals>('analytics/farmer/demand-signals/');
  return response.data;
};
