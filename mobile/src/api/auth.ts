import { apiClient } from './client';

export type MobileUserRole = 'farmer' | 'buyer';

export interface User {
  id: number;
  username?: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name?: string;
  user_type: MobileUserRole;
  gender?: 'male' | 'female' | 'others' | '';
  phone_number?: string;
  address?: string;
  profile_picture?: string | null;
  is_verified?: boolean;
  is_farmer_verified?: boolean;
  preferred_language?: 'en' | 'hi' | 'mr';
  farm_name?: string;
  created_at?: string;
  is_online?: boolean;
}

export interface RegisterPayload {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  password: string;
  confirm_password: string;
  user_type: MobileUserRole;
  phone_number?: string;
  gender?: string;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user?: User;
}

export interface RegisterResponse {
  user: User;
  token: string;
  refresh_token: string;
}

export interface BuyerProfile {
  id: number;
  user: User;
  company_name?: string;
  delivery_address?: string;
  preferences?: string;
}

export interface DashboardStats {
  total_orders: number;
  pending_orders: number;
  total_products?: number;
  total_revenue?: number;
}

export const loginApi = async (credentials: { email: string; password: string }): Promise<LoginResponse> => {
  const response = await apiClient.post<LoginResponse>('accounts/login/', credentials);
  return response.data;
};

export const registerApi = async (payload: RegisterPayload): Promise<RegisterResponse> => {
  const response = await apiClient.post<RegisterResponse>('accounts/register/', payload);
  return response.data;
};

export const getCurrentUserApi = async (): Promise<User> => {
  const response = await apiClient.get<User>('accounts/me/');
  return response.data;
};

export const updateProfileApi = async (data: Partial<User>): Promise<User> => {
  const response = await apiClient.patch<User>('accounts/me/', data);
  return response.data;
};

export const uploadProfilePictureApi = async (file: {
  uri: string;
  name?: string;
  type?: string;
}): Promise<User> => {
  const formData = new FormData();
  formData.append('profile_picture', {
    uri: file.uri,
    name: file.name || 'avatar.jpg',
    type: file.type || 'image/jpeg',
  } as unknown as Blob);
  const response = await apiClient.patch<User>('accounts/me/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const fetchBuyerProfileApi = async (): Promise<BuyerProfile | null> => {
  const response = await apiClient.get<BuyerProfile[] | { results: BuyerProfile[] }>('accounts/buyers/');
  const list = Array.isArray(response.data) ? response.data : (response.data?.results || []);
  return list[0] ?? null;
};

export const updateBuyerProfileApi = async (
  id: number,
  data: { company_name?: string; delivery_address?: string; preferences?: string }
): Promise<BuyerProfile> => {
  const response = await apiClient.patch<BuyerProfile>(`accounts/buyers/${id}/`, data);
  return response.data;
};

export const createBuyerProfileApi = async (data: {
  company_name?: string;
  delivery_address?: string;
  preferences?: string;
}): Promise<BuyerProfile> => {
  const response = await apiClient.post<BuyerProfile>('accounts/buyers/', data);
  return response.data;
};

export const logoutApi = async (
  refreshToken?: string | null,
  pushToken?: string | null
): Promise<void> => {
  if (refreshToken) {
    try {
      await apiClient.post('accounts/logout/', {
        refresh_token: refreshToken,
        ...(pushToken ? { push_token: pushToken } : {}),
      });
    } catch {
      // Ignore logout blacklist errors if expired
    }
  }
};

export const logoutAllApi = async (): Promise<void> => {
  await apiClient.post('accounts/logout-all/');
};

export const changePasswordApi = async (oldPassword: string, newPassword: string, confirmPassword?: string): Promise<void> => {
  await apiClient.post('accounts/change-password/', {
    old_password: oldPassword,
    new_password: newPassword,
    confirm_password: confirmPassword || newPassword,
  });
};

export const forgotPasswordApi = async (email: string): Promise<{ detail: string }> => {
  const response = await apiClient.post<{ detail: string }>('accounts/password-reset/', { email });
  return response.data;
};

export const resetPasswordApi = async (payload: {
  token: string;
  new_password: string;
  confirm_password: string;
}): Promise<{ detail: string }> => {
  const response = await apiClient.post<{ detail: string }>('accounts/password-reset-confirm/', payload);
  return response.data;
};

export const verifyEmailApi = async (token: string): Promise<{ detail: string }> => {
  const response = await apiClient.post<{ detail: string }>('accounts/verify-email/', { token });
  return response.data;
};

export const resendVerificationApi = async (email: string): Promise<{ detail: string }> => {
  const response = await apiClient.post<{ detail: string }>('accounts/resend-verification/', { email });
  return response.data;
};

export const changeEmailApi = async (payload: {
  new_email: string;
  password: string;
}): Promise<{ detail: string }> => {
  const response = await apiClient.post<{ detail: string }>('accounts/change-email/', payload);
  return response.data;
};

export const verifyEmailChangeApi = async (token: string): Promise<{ detail: string }> => {
  const response = await apiClient.post<{ detail: string }>('accounts/verify-email-change/', { token });
  return response.data;
};

export const deleteAccountApi = async (payload: {
  password: string;
  confirmation: string;
  reason?: string;
}): Promise<{ detail: string; user_id: number; audit_log_id: number }> => {
  const response = await apiClient.post<{ detail: string; user_id: number; audit_log_id: number }>(
    'accounts/delete-account/',
    payload
  );
  return response.data;
};

export const getDashboardStatsApi = async (): Promise<DashboardStats> => {
  const response = await apiClient.get<DashboardStats>('accounts/dashboard-stats/');
  return response.data;
};
