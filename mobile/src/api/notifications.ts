import { apiClient } from './client';

export interface NotificationDataPayload {
  kind?: string;
  order_id?: number;
  item_id?: number;
  crop_growth_id?: number;
  product_id?: number;
  product_slug?: string | null;
  reservation_id?: number;
  refund_id?: number;
  conversation_id?: number;
  status?: string;
  days_remaining?: number;
  fully_paid?: boolean;
  cod_collection_pending?: boolean;
  [key: string]: unknown;
}

export interface Notification {
  id: number;
  user: number;
  notification_type:
    | 'order_update'
    | 'payment_update'
    | 'refund_update'
    | 'harvest_reminder'
    | 'buyer_alert'
    | 'chat_message'
    | 'system'
    | string;
  title: string;
  message: string;
  data?: NotificationDataPayload;
  action_url?: string;
  is_read: boolean;
  created_at: string;
}

export const fetchNotifications = async (): Promise<Notification[]> => {
  const response = await apiClient.get<Notification[] | { results: Notification[] }>('notifications/');
  if (Array.isArray(response.data)) return response.data;
  return response.data.results || [];
};

export const fetchUnreadNotificationCount = async (): Promise<number> => {
  const response = await apiClient.get<{ unread_count: number }>('notifications/unread-count/');
  return Number(response.data?.unread_count || 0);
};

export const markAllNotificationsAsRead = async (): Promise<void> => {
  await apiClient.post('notifications/mark_all_read/');
};

export const markNotificationAsRead = async (id: number): Promise<void> => {
  await apiClient.patch(`notifications/${id}/`, { is_read: true });
};

export const registerPushDeviceTokenApi = async (payload: {
  token: string;
  platform: 'android' | 'ios';
  device_id?: string;
}): Promise<void> => {
  await apiClient.post('notifications/push-tokens/', payload);
};

export const deactivatePushDeviceTokenApi = async (token: string): Promise<void> => {
  await apiClient.post('notifications/push-tokens/deactivate/', { token });
};

export interface NotificationPreferenceSettings {
  followed_farm_updates: boolean;
  harvest_reminders: boolean;
  order_updates: boolean;
  cart_reminders: boolean;
  updated_at?: string;
}

export const fetchNotificationPreferences = async (): Promise<NotificationPreferenceSettings> => {
  const response = await apiClient.get<NotificationPreferenceSettings>('notifications/preferences/');
  return response.data;
};

export const updateNotificationPreferences = async (
  patch: Partial<NotificationPreferenceSettings>
): Promise<NotificationPreferenceSettings> => {
  const response = await apiClient.patch<NotificationPreferenceSettings>('notifications/preferences/', patch);
  return response.data;
};
