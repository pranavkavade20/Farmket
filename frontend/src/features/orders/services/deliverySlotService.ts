import api from '@/lib/api';

export interface DeliverySlot {
  id: number;
  slot_date: string;
  window_code: 'morning' | 'afternoon' | 'evening' | 'custom';
  label: string;
  start_time: string;
  end_time: string;
  capacity: number;
  reserved_count: number;
  remaining_capacity: number;
  cutoff_hours: number;
  cutoff_at: string;
  is_active: boolean;
  is_expired: boolean;
  is_available: boolean;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface AdminDeliverySlotSummary {
  active_slots: number;
  full_slots: number;
  total_capacity: number;
  total_reserved: number;
}

export function isSafeTrackingUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatSlotWindow(startTime?: string | null, endTime?: string | null): string {
  const s = (startTime || '').slice(0, 5);
  const e = (endTime || '').slice(0, 5);
  return s && e ? `${s}–${e}` : '';
}

export const deliverySlotService = {
  getAvailableSlots: async (params?: {
    date_from?: string;
    date_to?: string;
    include_full?: boolean;
  }): Promise<{ timezone: string; results: DeliverySlot[] }> => {
    const res = await api.get<{ timezone: string; results: DeliverySlot[] }>(
      '/orders/delivery-slots/',
      { params }
    );
    return res.data;
  },

  // Admin Web-only
  getAdminSlots: async (params?: {
    date_from?: string;
    date_to?: string;
    is_active?: boolean;
  }): Promise<{ timezone: string; summary: AdminDeliverySlotSummary; results: DeliverySlot[] }> => {
    const res = await api.get('/orders/admin/delivery-slots/', { params });
    return res.data;
  },

  createAdminSlot: async (payload: {
    slot_date: string;
    window_code: 'morning' | 'afternoon' | 'evening' | 'custom';
    label?: string;
    start_time: string;
    end_time: string;
    capacity: number;
    cutoff_hours: number;
  }): Promise<DeliverySlot> => {
    const res = await api.post<DeliverySlot>('/orders/admin/delivery-slots/', payload);
    return res.data;
  },

  updateAdminSlot: async (
    slotId: number,
    payload: { capacity?: number; cutoff_hours?: number; is_active?: boolean; label?: string }
  ): Promise<DeliverySlot> => {
    const res = await api.patch<DeliverySlot>(`/orders/admin/delivery-slots/${slotId}/`, payload);
    return res.data;
  },

  generateDefaultSlots: async (payload: {
    days: number;
    capacity?: number;
    cutoff_hours?: number;
    start_date?: string;
  }): Promise<{ created: number; skipped: number; days: number }> => {
    const res = await api.post('/orders/admin/delivery-slots/generate/', payload);
    return res.data;
  },
};
