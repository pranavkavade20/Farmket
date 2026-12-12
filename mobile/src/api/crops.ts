import { apiClient } from './client';
import { resolveMediaUrl } from './config';
import type { Product } from './products';

export type CropStageType = 'PLANTED' | 'GROWING' | 'NEAR_HARVEST' | 'HARVESTED';
export type ReservationStatusType = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export interface CropStageHistory {
  id: number;
  previous_stage: CropStageType | null;
  current_stage: CropStageType;
  updated_by: number;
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
  price?: string | number;
  crop_stage?: CropStageType;
  expected_harvest_date?: string;
  product_slug?: string;
  image?: string | null;
  quantity_reserved: string | number;
  reservation_status: ReservationStatusType;
  reserved_at: string;
  expected_delivery_date?: string;
}

export interface CropGrowth {
  id: number;
  farmer: number;
  farmer_name: string;
  crop_name: string;
  product?: number;
  product_details?: Product;
  sowing_date: string;
  expected_harvest_date: string;
  actual_harvest_date?: string | null;
  expected_quantity: string | number;
  available_quantity: string | number;
  stage: CropStageType;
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
  stage_history?: CropStageHistory[];
  reservations?: CropReservation[];
  followers_count?: number;
  is_followed?: boolean;
}

export interface CropsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: CropGrowth[];
}

export interface ReservationsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: CropReservation[];
}

const normalizeReservation = (r: CropReservation): CropReservation => ({
  ...r,
  image: resolveMediaUrl(r.image) || r.image,
});

export const fetchCrops = async ({
  pageParam = 'crops/',
  search = '',
  stage = '',
  farmer,
}: {
  pageParam?: string;
  search?: string;
  stage?: string;
  farmer?: number;
} = {}): Promise<CropsResponse> => {
  let url = pageParam;
  if (url.startsWith('http')) {
    const parsed = new URL(url);
    url = (parsed.pathname + parsed.search).replace(/^\/?api\//, '');
  } else if (url.startsWith('/api/')) {
    url = url.replace(/^\/?api\//, '');
  }
  const params: string[] = [];

  if (search && !url.includes('search=')) {
    params.push(`search=${encodeURIComponent(search)}`);
  }
  if (stage && !url.includes('stage=')) {
    params.push(`stage=${encodeURIComponent(stage)}`);
  }
  if (farmer && !url.includes('farmer=')) {
    params.push(`farmer=${farmer}`);
  }

  if (params.length > 0) {
    url += (url.includes('?') ? '&' : '?') + params.join('&');
  }

  const response = await apiClient.get<CropsResponse | CropGrowth[]>(url);
  if (Array.isArray(response.data)) {
    return {
      count: response.data.length,
      next: null,
      previous: null,
      results: response.data,
    };
  }
  return response.data;
};

export const fetchCropDetail = async (id: number): Promise<CropGrowth> => {
  const response = await apiClient.get<CropGrowth>(`crops/${id}/`);
  return response.data;
};

export const fetchUpcomingHarvests = async (): Promise<CropGrowth[]> => {
  const response = await apiClient.get<CropsResponse | CropGrowth[]>('crops/upcoming/');
  if (Array.isArray(response.data)) return response.data;
  return response.data.results || [];
};

export interface CropPlanningSummary {
  as_of_ist_date: string;
  summary: {
    total_batches: number;
    active_batches: number;
    harvested_batches: number;
    overdue_batches: number;
    upcoming_7d_batches: number;
    cutoff_locked_batches: number;
    total_expected_yield: number;
    total_reserved_yield: number;
    avg_harvest_variance_days: number | null;
  };
}

export const fetchCropPlanningSummary = async (): Promise<CropPlanningSummary> => {
  const response = await apiClient.get<CropPlanningSummary>('crops/planning-summary/');
  return response.data;
};

export const createCrop = async (payload: {
  product?: number;
  sowing_date: string;
  expected_harvest_date: string;
  expected_quantity: number | string;
  prebook_cutoff_days?: number;
  stage?: CropStageType;
  organic?: boolean;
  notes?: string;
}): Promise<CropGrowth> => {
  const response = await apiClient.post<CropGrowth>('crops/', payload);
  return response.data;
};

export const updateCropStage = async (
  id: number,
  payload: { stage: CropStageType; remarks?: string }
): Promise<CropGrowth> => {
  const response = await apiClient.post<CropGrowth>(`crops/${id}/update_stage/`, payload);
  return response.data;
};

export const reserveCrop = async (
  id: number,
  payload: { quantity: number; expected_delivery_date?: string }
): Promise<CropReservation> => {
  const response = await apiClient.post<CropReservation>(`crops/${id}/reserve/`, payload);
  return normalizeReservation(response.data);
};

export const followCrop = async (id: number): Promise<void> => {
  await apiClient.post(`crops/${id}/follow/`);
};

export const unfollowCrop = async (id: number): Promise<void> => {
  await apiClient.post(`crops/${id}/unfollow/`);
};

export const fetchReservations = async (): Promise<CropReservation[]> => {
  const response = await apiClient.get<ReservationsResponse | CropReservation[]>('crops/reservations/');
  const raw = Array.isArray(response.data) ? response.data : (response.data.results || []);
  return raw.map(normalizeReservation);
};

export const approveReservation = async (id: number): Promise<void> => {
  await apiClient.post(`crops/reservations/${id}/approve/`);
};

export const rejectReservation = async (id: number): Promise<void> => {
  await apiClient.post(`crops/reservations/${id}/reject/`);
};

export const cancelReservation = async (id: number): Promise<void> => {
  await apiClient.post(`crops/reservations/${id}/cancel/`);
};
