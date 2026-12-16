export type CropStage = "PLANTED" | "GROWING" | "NEAR_HARVEST" | "HARVESTED";

export interface CropStageHistory {
  id: number;
  previous_stage: CropStage | null;
  current_stage: CropStage;
  updated_by: number | null;
  updated_by_name: string;
  remarks: string;
  timestamp: string;
}

export interface CropReservation {
  id: number;
  buyer: number;
  buyer_name: string;
  buyer_email?: string;
  buyer_phone?: string;
  crop_growth: number;
  crop_name: string;
  farmer_name?: string;
  farmer_id?: number;
  farmer_phone?: string;
  unit?: string;
  price?: string;
  crop_stage?: CropStage;
  expected_harvest_date?: string;
  product_slug?: string | null;
  image?: string | null;
  quantity_reserved: string;
  reservation_status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  reserved_at: string;
  expected_delivery_date: string | null;
}

import type { Product } from './index';

export interface CropGrowth {
  id: number;
  farmer: number;
  farmer_name: string;
  crop_name: string;
  product: number | null;
  product_details: Partial<Product> | null;
  sowing_date: string;
  expected_harvest_date: string;
  actual_harvest_date: string | null;
  expected_quantity: string;
  available_quantity: string;
  stage: CropStage;
  progress: number;
  organic: boolean;
  prebook_cutoff_days?: number;
  prebook_closes_on?: string | null;
  is_prebook_cutoff_reached?: boolean;
  days_until_harvest?: number | null;
  schedule_status?: 'completed' | 'overdue' | 'due_soon' | 'on_track';
  notes: string;
  created_at: string;
  last_updated: string;
  stage_history: CropStageHistory[];
  reservations: CropReservation[];
  followers_count: number;
  is_followed: boolean;
}

export type WeatherAdvisoryStatus =
  | 'ok'
  | 'stale'
  | 'location_unavailable'
  | 'not_configured'
  | 'rate_limited'
  | 'provider_unavailable';

export type WeatherAdvisoryType =
  | 'rain_expected'
  | 'heavy_rain_risk'
  | 'high_temperature'
  | 'strong_wind'
  | 'low_temperature'
  | 'no_significant_alert';

export type WeatherAdvisorySeverity = 'high' | 'medium' | 'low' | 'info';

export interface WeatherCurrentObservation {
  observed_at: string | null;
  temperature_c: number | null;
  feels_like_c: number | null;
  temp_min_c: number | null;
  temp_max_c: number | null;
  humidity_pct: number | null;
  wind_speed_ms: number | null;
  wind_speed_kmh: number | null;
  rain_1h_mm: number | null;
  rain_3h_mm: number | null;
  cloudiness_pct: number | null;
  condition: string | null;
  description: string | null;
  icon: string | null;
}

export interface WeatherForecastDay {
  date: string;
  temp_min_c: number | null;
  temp_max_c: number | null;
  condition: string | null;
  description: string | null;
  icon: string | null;
  rain_probability_pct: number | null;
  rain_volume_mm: number | null;
  humidity_avg_pct: number | null;
  wind_speed_max_ms: number | null;
  wind_speed_max_kmh: number | null;
  slots_count: number;
}

export interface WeatherAdvisoryItem {
  advisory_type: WeatherAdvisoryType | string;
  severity: WeatherAdvisorySeverity;
  title: string;
  description: string;
  relevant_window: string;
  source: string;
  generated_at: string;
  is_alert: boolean;
}

export interface CropWeatherAdvisoryResponse {
  status: WeatherAdvisoryStatus;
  provider: string;
  configured: boolean;
  location_available: boolean;
  crop: {
    id: number;
    name: string;
    stage: CropStage;
    expected_harvest_date: string | null;
  };
  location: {
    label: string;
    timezone_offset_seconds: number | null;
  };
  retrieved_at: string;
  forecast_updated_at: string | null;
  current: WeatherCurrentObservation | null;
  forecast: WeatherForecastDay[];
  advisories: WeatherAdvisoryItem[];
  cache: {
    current_hit: boolean;
    forecast_hit: boolean;
    current_ttl_seconds: number;
    forecast_ttl_seconds: number;
    is_stale: boolean;
    stale_reason: string | null;
    source_label: string;
  };
  disclaimer: string;
  message: string | null;
}
