import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE_URL, WS_BASE_URL } from '@/config/env';
import {
  clearBrowserAuthSession,
  refreshSessionAccessToken,
} from '@/lib/api/tokenRefresh';

export interface NotificationPayloadData {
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

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  notification_type?: string;
  data?: NotificationPayloadData;
}

export type NotificationWsEvent =
  | {
      type: 'notification.created';
      notification: NotificationItem;
      unread_count: number;
    }
  | {
      type: 'notification.read';
      notification_id: number;
      unread_count: number;
    }
  | {
      type: 'notification.all_read';
      unread_count: number;
    }
  | {
      type: 'auth.force_disconnect';
      reason?: string;
    }
  | {
      type: 'pong';
    }
  | {
      type: 'error';
      code?: string;
      detail?: string;
    };

export interface UseNotificationWebSocketOptions {
  enabled: boolean;
  onEvent: (event: NotificationWsEvent) => void;
  onOpenSync?: () => void;
}

export interface UseNotificationWebSocketReturn {
  isConnected: boolean;
}

const REFRESH_ENDPOINT = `${API_BASE_URL}/accounts/login/refresh/`;
const MAX_BACKOFF_MS = 30_000;
const BASE_BACKOFF_MS = 2_000;

export function useNotificationWebSocket({
  enabled,
  onEvent,
  onOpenSync,
}: UseNotificationWebSocketOptions): UseNotificationWebSocketReturn {
  const [isConnected, setIsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isUnmountedRef = useRef(false);
  const authStoppedRef = useRef(false);
  const refreshAttemptedForAuthErrorRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const onEventRef = useRef(onEvent);
  const onOpenSyncRef = useRef(onOpenSync);
  const connectRef = useRef<() => void>(() => {});

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onOpenSyncRef.current = onOpenSync;
  }, [onOpenSync]);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const safelyCloseWs = useCallback((ws: WebSocket | null) => {
    if (!ws) return;
    ws.onopen = null;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;

    if (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN) {
      try {
        ws.close(1000, 'Closing notification stream');
      } catch {
        // Ignore socket teardown errors.
      }
    }
  }, []);

  const scheduleReconnect = useCallback(() => {
    if (!enabled || isUnmountedRef.current || authStoppedRef.current) return;
    clearReconnectTimer();
    const delay = Math.min(
      BASE_BACKOFF_MS * Math.pow(2, reconnectAttemptRef.current),
      MAX_BACKOFF_MS
    );
    reconnectAttemptRef.current += 1;
    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      connectRef.current();
    }, delay);
  }, [clearReconnectTimer, enabled]);

  const connect = useCallback(() => {
    if (!enabled || isUnmountedRef.current || authStoppedRef.current) return;

    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const token = localStorage.getItem('access_token');
    if (!token) return;

    if (wsRef.current) {
      safelyCloseWs(wsRef.current);
      wsRef.current = null;
    }

    try {
      const ws = new WebSocket(`${WS_BASE_URL}/ws/notifications/?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isUnmountedRef.current) {
          safelyCloseWs(ws);
          return;
        }
        const wasReconnect = reconnectAttemptRef.current > 0;
        reconnectAttemptRef.current = 0;
        refreshAttemptedForAuthErrorRef.current = false;
        setIsConnected(true);
        if (wasReconnect) {
          onOpenSyncRef.current?.();
        }
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as NotificationWsEvent;
          if (parsed.type === 'auth.force_disconnect') {
            authStoppedRef.current = true;
            clearReconnectTimer();
            safelyCloseWs(ws);
            wsRef.current = null;
            setIsConnected(false);
            clearBrowserAuthSession();
            return;
          }
          onEventRef.current(parsed);
        } catch (err) {
          console.error('Failed to parse notification WebSocket event', err);
        }
      };

      ws.onerror = () => {
        // Closed handler performs bounded reconnect / token refresh.
      };

      ws.onclose = async (closeEvent) => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (isUnmountedRef.current) return;
        setIsConnected(false);

        if (closeEvent.code === 1000 || authStoppedRef.current || !enabled) {
          return;
        }

        if (closeEvent.code === 4001) {
          if (refreshAttemptedForAuthErrorRef.current) {
            authStoppedRef.current = true;
            return;
          }
          refreshAttemptedForAuthErrorRef.current = true;
          try {
            await refreshSessionAccessToken(REFRESH_ENDPOINT);
            if (!isUnmountedRef.current && !authStoppedRef.current && enabled) {
              connectRef.current();
            }
          } catch {
            authStoppedRef.current = true;
          }
          return;
        }

        scheduleReconnect();
      };
    } catch (err) {
      console.error('Notification WebSocket init error', err);
      scheduleReconnect();
    }
  }, [clearReconnectTimer, enabled, safelyCloseWs, scheduleReconnect]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    isUnmountedRef.current = false;
    authStoppedRef.current = false;
    refreshAttemptedForAuthErrorRef.current = false;
    reconnectAttemptRef.current = 0;

    if (enabled) {
      connect();
    } else {
      clearReconnectTimer();
      safelyCloseWs(wsRef.current);
      wsRef.current = null;
    }

    return () => {
      isUnmountedRef.current = true;
      clearReconnectTimer();
      safelyCloseWs(wsRef.current);
      wsRef.current = null;
    };
  }, [clearReconnectTimer, connect, enabled, safelyCloseWs]);

  return { isConnected: enabled && isConnected };
}
