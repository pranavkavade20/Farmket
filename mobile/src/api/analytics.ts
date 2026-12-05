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
