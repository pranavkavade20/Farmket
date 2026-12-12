import api from '@/lib/api';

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

export interface TrendPoint {
  month: string;
  revenue?: number;
  orders?: number;
  spent?: number;
}

export interface TopProduct {
  name: string;
  views: number;
  price: string;
  stock_quantity: number;
  is_available: boolean;
}

export interface CategoryData {
  name: string;
  value: number;
}

export interface RecentOrder {
  id: number;
  order_number: string;
  status: string;
  total_amount: string;
  created_at: string;
}

export interface FarmerAnalyticsData {
  kpis: FarmerAnalyticsKPIs;
  revenue_trend: TrendPoint[];
  orders_trend: TrendPoint[];
  top_products: TopProduct[];
  category_distribution: CategoryData[];
  recent_orders: RecentOrder[];
}

export interface BuyerAnalyticsData {
  kpis: {
    total_orders: number;
    pending_orders: number;
    total_spent: number;
  };
  spend_trend: TrendPoint[];
}

export interface PlatformStats {
  total_farmers: number;
  verified_farmers: number;
  total_buyers: number;
  total_orders: number;
  completed_orders: number;
  total_products: number;
  cities_count: number;
  partners: string[];
}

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
  waitlist_queues: Array<{
    crop_growth_id: number;
    product_id: number | null;
    product_name: string;
    product_slug: string | null;
    unit: string;
    stage: string;
    expected_harvest_date: string | null;
    available_quantity: number;
    waiting_buyers: number;
    unnotified_buyers: number;
    requested_quantity: number;
    capacity_shortfall: number;
  }>;
  restock_suggestions: Array<{
    product_id: number;
    product_name: string;
    product_slug: string;
    unit: string;
    current_stock: number;
    low_stock_threshold: number;
    is_low_stock: boolean;
    units_ordered_30d: number;
    orders_30d: number;
    waitlist_buyers: number;
    waitlist_quantity: number;
    suggested_restock_units: number;
    priority: 'high' | 'medium' | 'normal';
  }>;
  category_momentum: Array<{
    category_id: number;
    category_name: string;
    orders_30d: number;
    units_30d: number;
    waitlist_buyers: number;
    waitlist_quantity: number;
    sufficient_data: boolean;
  }>;
  methodology_note: string;
}

export const analyticsService = {
  getFarmerAnalytics: async (): Promise<FarmerAnalyticsData> => {
    const res = await api.get<FarmerAnalyticsData>('/analytics/farmer/');
    return res.data;
  },

  getBuyerAnalytics: async (): Promise<BuyerAnalyticsData> => {
    const res = await api.get<BuyerAnalyticsData>('/analytics/buyer/');
    return res.data;
  },

  getPlatformStats: async (): Promise<PlatformStats> => {
    const res = await api.get<PlatformStats>('/analytics/platform-stats/');
    return res.data;
  },

  getFarmerDemandSignals: async (): Promise<FarmerDemandSignals> => {
    const res = await api.get<FarmerDemandSignals>('/analytics/farmer/demand-signals/');
    return res.data;
  },
};
