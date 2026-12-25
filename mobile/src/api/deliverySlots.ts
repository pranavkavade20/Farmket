import { apiClient } from './client';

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
}

export function isSafeTrackingUrl(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim().toLowerCase();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

export function formatSlotWindow(startTime?: string | null, endTime?: string | null): string {
  const s = (startTime || '').slice(0, 5);
  const e = (endTime || '').slice(0, 5);
  return s && e ? `${s}–${e}` : '';
}

export const fetchAvailableDeliverySlots = async (): Promise<{
  timezone: string;
  results: DeliverySlot[];
}> => {
  const response = await apiClient.get<{ timezone: string; results: DeliverySlot[] }>(
    'orders/delivery-slots/'
  );
  return response.data;
};
