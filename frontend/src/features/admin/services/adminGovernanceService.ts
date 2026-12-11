import api from '@/lib/api';
import type { FarmerProfileData } from '@/features/farmer/services/farmerService';
import type { FarmerVerificationStatus, PaginatedResponse, UserType } from '@/types';

export interface AdminGovernanceUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  user_type: UserType;
  is_active: boolean;
  is_verified: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  created_at: string;
  last_login: string | null;
  farmer_profile_summary: {
    id: number;
    farm_name: string;
    location: string;
    verification_status: FarmerVerificationStatus;
    is_farmer_verified: boolean;
    organic_certified: boolean;
  } | null;
}

export interface AdminAuditLogEntry {
  id: number;
  actor: number | null;
  actor_email: string;
  actor_username: string;
  action: string;
  target_type: string;
  target_id: number;
  target_label: string;
  reason: string;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export const adminGovernanceService = {
  getUsers: async (params?: {
    search?: string;
    user_type?: string;
    is_active?: string;
    page?: number;
  }): Promise<PaginatedResponse<AdminGovernanceUser>> => {
    const response = await api.get<PaginatedResponse<AdminGovernanceUser>>('/accounts/users/', {
      params,
    });
    return response.data;
  },

  suspendUser: async (
    userId: number,
    reason: string
  ): Promise<{ user: AdminGovernanceUser; audit_log_id: number; sessions_revoked: number }> => {
    const response = await api.post<{
      user: AdminGovernanceUser;
      audit_log_id: number;
      sessions_revoked: number;
    }>(`/accounts/users/${userId}/suspend/`, { reason });
    return response.data;
  },

  reactivateUser: async (
    userId: number,
    reason?: string
  ): Promise<{ user: AdminGovernanceUser; audit_log_id: number }> => {
    const response = await api.post<{ user: AdminGovernanceUser; audit_log_id: number }>(
      `/accounts/users/${userId}/reactivate/`,
      { reason: reason ?? '' }
    );
    return response.data;
  },

  getVerificationQueue: async (params?: {
    verification_status?: string;
    search?: string;
    page?: number;
  }): Promise<PaginatedResponse<FarmerProfileData>> => {
    const response = await api.get<PaginatedResponse<FarmerProfileData>>(
      '/accounts/farmers/verification-queue/',
      { params }
    );
    return response.data;
  },

  verifyFarmer: async (profileId: number, notes?: string): Promise<FarmerProfileData> => {
    const response = await api.post<FarmerProfileData>(
      `/accounts/farmers/${profileId}/verify/`,
      { notes: notes ?? '' }
    );
    return response.data;
  },

  rejectFarmer: async (profileId: number, reason: string): Promise<FarmerProfileData> => {
    const response = await api.post<FarmerProfileData>(
      `/accounts/farmers/${profileId}/reject-verification/`,
      { reason }
    );
    return response.data;
  },

  getAuditLogs: async (params?: {
    action?: string;
    search?: string;
    page?: number;
  }): Promise<PaginatedResponse<AdminAuditLogEntry>> => {
    const response = await api.get<PaginatedResponse<AdminAuditLogEntry>>('/accounts/audit-logs/', {
      params,
    });
    return response.data;
  },
};
