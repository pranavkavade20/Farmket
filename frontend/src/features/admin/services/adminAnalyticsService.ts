import api from '@/lib/api';

export interface AdminKPIs {
  total_farmers: number;
  total_buyers: number;
  total_products: number;
  total_orders: number;
  total_revenue: number;
  collected_revenue?: number;
  gross_order_value?: number;
  refunded_amount?: number;
  new_farmers_month: number;
  new_buyers_month: number;
  new_products_month: number;
  active_users: number;
}

export interface TrendPoint {
  date: string;
  revenue?: number;
  farmers?: number;
  buyers?: number;
}

export interface BusinessInsightItem {
  id: number;
  insight_type: 'demand' | 'supply' | 'revenue' | 'user' | 'operations' | string;
  title: string;
  message: string;
  is_actionable: boolean;
  insight_key: string | null;
  snapshot_date: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsSnapshotItem {
  id: number;
  date: string;
  total_farmers: number;
  total_buyers: number;
  active_users: number;
  total_products: number;
  total_orders: number;
  total_revenue: string;
  created_at: string;
}

export interface AdminExecutiveData {
  kpis: AdminKPIs;
  revenue_trend: TrendPoint[];
  user_trend: TrendPoint[];
  snapshot_summary?: {
    count: number;
    latest_date: string | null;
    recent_snapshots: AnalyticsSnapshotItem[];
  };
  insights?: BusinessInsightItem[];
}

export interface UserGrowthData {
  month: string;
  farmer: number;
  buyer: number;
}

export interface AdminUserData {
  user_growth: UserGrowthData[];
  total_farmers?: number;
  total_buyers?: number;
  new_farmers_month?: number;
  new_buyers_month?: number;
  active_users?: number;
}

export interface CategoryData {
  name: string;
  value: number;
}

export interface OrderStatusData {
  status: string;
  count: number;
}

export interface AdminMarketplaceData {
  order_status: OrderStatusData[];
  top_categories: CategoryData[];
  total_orders?: number;
  delivered_orders?: number;
  pending_orders?: number;
  total_revenue?: number;
  collected_revenue?: number;
  gross_order_value?: number;
  refunded_amount?: number;
}

export interface TopCropData {
  name: string;
  count: number;
}

export interface HarvestData {
  id?: number;
  product: string;
  farmer: string;
  expected_date: string;
  stage?: string;
  expected_quantity?: number;
  available_quantity?: number;
  organic?: boolean;
}

export interface AdminCropData {
  top_crops: TopCropData[];
  upcoming_harvests: HarvestData[];
  total_tracked_crops?: number;
}

export interface AdminDemandOverviewData {
  window_days: number;
  sufficient_data: boolean;
  summary: {
    categories_count: number;
    tight_supply_categories: number;
    active_waitlist_buyers: number;
    orders_30d: number;
  };
  categories: Array<{
    category_id: number;
    category_name: string;
    orders_30d: number;
    units_ordered_30d: number;
    active_listings: number;
    total_available_stock: number;
    low_stock_listings: number;
    waitlist_buyers: number;
    waitlist_quantity: number;
    supply_gap_indicator: 'tight' | 'balanced' | 'surplus';
  }>;
  top_waitlisted_crops: Array<{
    crop_growth_id: number;
    product_name: string;
    unit: string;
    farmer_name: string;
    stage: string;
    available_quantity: number;
    waiting_buyers: number;
    requested_quantity: number;
  }>;
  methodology_note: string;
}

export const adminAnalyticsService = {
  getExecutiveOverview: async (): Promise<AdminExecutiveData> => {
    const res = await api.get<AdminExecutiveData>('/analytics/admin/executive/');
    return res.data;
  },

  getUserAnalytics: async (): Promise<AdminUserData> => {
    const res = await api.get<AdminUserData>('/analytics/admin/users/');
    return res.data;
  },

  getMarketplaceAnalytics: async (): Promise<AdminMarketplaceData> => {
    const res = await api.get<AdminMarketplaceData>('/analytics/admin/marketplace/');
    return res.data;
  },

  getCropAnalytics: async (): Promise<AdminCropData> => {
    const res = await api.get<AdminCropData>('/analytics/admin/crops/');
    return res.data;
  },

  getInsights: async (params?: {
    insight_type?: string;
    is_actionable?: string;
  }): Promise<{ count: number; results: BusinessInsightItem[]; snapshots: AnalyticsSnapshotItem[] }> => {
    const res = await api.get<{
      count: number;
      results: BusinessInsightItem[];
      snapshots: AnalyticsSnapshotItem[];
    }>('/analytics/admin/insights/', { params });
    return res.data;
  },

  generateInsights: async (): Promise<{
    generated_date: string;
    count: number;
    results: BusinessInsightItem[];
  }> => {
    const res = await api.post<{
      generated_date: string;
      count: number;
      results: BusinessInsightItem[];
    }>('/analytics/admin/insights/generate/');
    return res.data;
  },

  getDemandOverview: async (): Promise<AdminDemandOverviewData> => {
    const res = await api.get<AdminDemandOverviewData>('/analytics/admin/demand-overview/');
    return res.data;
  },

  exportReport: async (type: string) => {
    const res = await api.get(`/analytics/admin/export/?type=${type}`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(
      new Blob([res.data], { type: 'text/csv;charset=utf-8;' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${type}_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
};
