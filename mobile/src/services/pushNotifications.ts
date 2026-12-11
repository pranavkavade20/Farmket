import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  deactivatePushDeviceTokenApi,
  registerPushDeviceTokenApi,
  type NotificationDataPayload,
} from '../api/notifications';
import { storage } from '../utils/storage';

let handlerConfigured = false;
let channelsConfigured = false;

export function configureNotificationBehavior(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch (err) {
    console.log('[Push] Notification handler init notice:', err);
  }
}

async function ensureAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android' || channelsConfigured) return;
  channelsConfigured = true;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'General Notifications',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: '#16C85A',
    });
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'Orders & Payments',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 200, 250],
      lightColor: '#16C85A',
    });
  } catch (err) {
    console.log('[Push] Channel init notice:', err);
  }
}

function getEasProjectId(): string | undefined {
  const fromExpoConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
    ?.eas?.projectId;
  const fromEasConfig = (Constants as unknown as { easConfig?: { projectId?: string } })?.easConfig
    ?.projectId;
  const fromEnv = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  const resolved = fromExpoConfig || fromEasConfig || fromEnv;
  return typeof resolved === 'string' && resolved.trim().length > 0 ? resolved.trim() : undefined;
}

export async function registerDeviceForPushNotificationsAsync(
  userRole?: string | null
): Promise<string | null> {
  const role = (userRole || '').toLowerCase();
  if (role !== 'buyer' && role !== 'farmer') {
    return null;
  }

  if (Platform.OS === 'web' || !Device.isDevice) {
    return null;
  }

  const projectId = getEasProjectId();
  const isExpoGoStore =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo';

  if (!projectId) {
    console.log(
      '[Push] Skipping remote Expo push registration: EAS projectId is not configured yet.'
    );
    return null;
  }

  if (Platform.OS === 'android' && isExpoGoStore) {
    console.log(
      '[Push] Remote Android push requires an EAS development/production build; skipping in Expo Go.'
    );
    return null;
  }

  try {
    await ensureAndroidNotificationChannels();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    const expoToken = tokenResponse?.data?.trim();
    if (!expoToken) {
      return null;
    }

    const platform: 'android' | 'ios' = Platform.OS === 'ios' ? 'ios' : 'android';
    const deviceId = Device.modelId || Device.modelName || `${platform}-device`;

    await registerPushDeviceTokenApi({
      token: expoToken,
      platform,
      device_id: deviceId,
    });
    await storage.setPushToken(expoToken);
    return expoToken;
  } catch (err) {
    // Missing FCM credentials or Expo Go runtime differences must never crash Mobile
    console.log('[Push] Push registration skipped safely:', err);
    return null;
  }
}

export async function unregisterDevicePushTokenAsync(): Promise<void> {
  try {
    const cachedToken = await storage.getPushToken();
    if (cachedToken) {
      try {
        await deactivatePushDeviceTokenApi(cachedToken);
      } catch {
        // Ignore network/401 errors during logout cleanup
      }
      await storage.clearPushToken();
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

const SAFE_ROUTE_SEGMENT_RE = /^[A-Za-z0-9_-]+$/;

function toSafePositiveId(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

function toSafeRouteSegment(value: unknown): string | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return String(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (SAFE_ROUTE_SEGMENT_RE.test(trimmed)) {
      return trimmed;
    }
  }
  return null;
}

export function resolveNotificationRoute(
  notificationType: string | undefined,
  data: NotificationDataPayload | undefined,
  title: string | undefined,
  userRole: string | undefined
): string | null {
  const type = (notificationType || '').toLowerCase();
  const role = (userRole || '').toLowerCase();
  const isFarmer = role === 'farmer';
  const kind = typeof data?.kind === 'string' ? data.kind.trim().toLowerCase() : null;
  const orderId = toSafePositiveId(data?.order_id);
  const conversationId = toSafePositiveId(data?.conversation_id);
  const productSlugOrId =
    toSafeRouteSegment(data?.product_slug) ?? toSafeRouteSegment(data?.product_id);

  // 1. Prefer structured metadata (data.kind + validated IDs) over title substring heuristics
  if (kind) {
    switch (kind) {
      case 'chat_message':
        return conversationId ? `/chat/${conversationId}` : '/(tabs)/chat';
      case 'order_placed':
      case 'order_cancelled':
      case 'item_status':
      case 'item_delivered':
      case 'item_cancelled':
      case 'reservation_cancelled':
      case 'payment_pending':
      case 'payment_verified':
      case 'payment_failed':
      case 'cod_collected':
      case 'cod_collected_by_admin':
      case 'refund_processed':
      case 'refund_failed':
      case 'late_capture_refund':
        return orderId ? `/order/${orderId}` : '/(tabs)/orders';
      case 'reservation':
        return '/prebookings';
      case 'harvest_reminder':
        return isFarmer ? '/farmer/crops' : '/(tabs)/search';
      case 'waitlist':
      case 'crop_stage':
      case 'harvest_alert':
        if (!isFarmer && productSlugOrId) {
          return `/product/${productSlugOrId}`;
        }
        return isFarmer ? '/farmer/crops' : '/(tabs)/search';
      case 'farmer_profile':
        return '/edit-profile?tab=workspace';
      case 'farmer_post':
        return role === 'farmer' ? '/farmer/posts' : null;
      default:
        break;
    }
  }

  // 2. Legacy notification_type fallback
  if (type === 'chat_message') {
    return conversationId ? `/chat/${conversationId}` : '/(tabs)/chat';
  }
  if (type === 'order_update' || type === 'payment_update' || type === 'refund_update' || type === 'order') {
    return orderId ? `/order/${orderId}` : '/(tabs)/orders';
  }
  if (type === 'reservation' || (type === 'system' && title?.toLowerCase().includes('pre-book'))) {
    return '/prebookings';
  }
  if (type === 'harvest_reminder' || type === 'stage_update') {
    return isFarmer ? '/farmer/crops' : '/(tabs)/search';
  }
  if (type === 'buyer_alert') {
    if (!isFarmer && productSlugOrId) {
      return `/product/${productSlugOrId}`;
    }
    return isFarmer ? '/farmer/crops' : '/(tabs)/search';
  }
  return null;
}
