import { apiClient } from './client';
import { resolveMediaUrl } from './config';
import type { User } from './auth';

export type FarmerVerificationStatus = 'pending' | 'verified' | 'rejected';

export interface FarmerProfile {
  id: number;
  user: User;
  farm_name: string;
  farm_size: string;
  location: string;
  latitude?: string | null;
  longitude?: string | null;
  organic_certified: boolean;
  description: string;
  rating: string | number;
  total_sales: number;
  is_farmer_verified?: boolean;
  is_saved?: boolean;
  verification_status?: FarmerVerificationStatus;
  verification_notes?: string;
  verified_at?: string | null;
  verified_by?: number | null;
}

export interface FarmerProfilePayload {
  farm_name?: string;
  farm_size?: string;
  location?: string;
  organic_certified?: boolean;
  description?: string;
}

export interface FarmerProfileResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: FarmerProfile[];
}

/**
 * Normalizes user avatar/media url in farmer profile.
 */
const normalizeFarmerMedia = (profile: FarmerProfile): FarmerProfile => {
  if (profile.user && profile.user.profile_picture) {
    profile.user.profile_picture =
      resolveMediaUrl(profile.user.profile_picture) || profile.user.profile_picture;
  }
  return profile;
};

/**
 * Fetch a farmer's public profile by farmer ID or user ID.
 */
export const fetchFarmerProfile = async (idOrUserId: number | string): Promise<FarmerProfile> => {
  try {
    // 1. First attempt direct profile lookup by ID
    const directRes = await apiClient.get<FarmerProfile>(`accounts/farmers/${idOrUserId}/`);
    return normalizeFarmerMedia(directRes.data);
  } catch (err: any) {
    // 2. If 404, attempt lookup by user ID
    if (err?.response?.status === 404 || typeof idOrUserId === 'number' || !isNaN(Number(idOrUserId))) {
      const userRes = await apiClient.get<FarmerProfileResponse>(`accounts/farmers/?user=${idOrUserId}`);
      if (userRes.data?.results && userRes.data.results.length > 0) {
        return normalizeFarmerMedia(userRes.data.results[0]);
      }
    }
    throw err;
  }
};

/**
 * Fetch all farmers or search farmers
 */
export const fetchFarmers = async (): Promise<FarmerProfile[]> => {
  const res = await apiClient.get<FarmerProfileResponse | FarmerProfile[]>('accounts/farmers/');
  const list = Array.isArray(res.data) ? res.data : (res.data?.results || []);
  return list.map(normalizeFarmerMedia);
};

export const updateFarmerProfile = async (
  idOrUserId: number | string,
  payload: FarmerProfilePayload
): Promise<FarmerProfile> => {
  const res = await apiClient.patch<FarmerProfile>(`accounts/farmers/${idOrUserId}/`, payload);
  return normalizeFarmerMedia(res.data);
};

export const saveFarmer = async (
  farmerProfileId: number
): Promise<{ saved: boolean; already_saved?: boolean }> => {
  const res = await apiClient.post<{ saved: boolean; already_saved?: boolean }>(
    `accounts/farmers/${farmerProfileId}/save/`
  );
  return res.data;
};

export const unsaveFarmer = async (farmerProfileId: number): Promise<{ saved: boolean }> => {
  const res = await apiClient.delete<{ saved: boolean }>(
    `accounts/farmers/${farmerProfileId}/save/`
  );
  return res.data;
};

export const fetchSavedFarmers = async (page = 1): Promise<FarmerProfileResponse> => {
  const res = await apiClient.get<FarmerProfileResponse | FarmerProfile[]>(
    `accounts/farmers/saved/?page=${page}`
  );
  if (Array.isArray(res.data)) {
    return {
      count: res.data.length,
      next: null,
      previous: null,
      results: res.data.map(normalizeFarmerMedia),
    };
  }
  return {
    ...res.data,
    results: (res.data.results || []).map(normalizeFarmerMedia),
  };
};
