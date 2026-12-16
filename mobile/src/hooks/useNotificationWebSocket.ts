import { useCallback, useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { getNotificationsWsUrl } from '../api/config';
import { refreshMobileAccessToken } from '../api/client';
import type { Notification } from '../api/notifications';
import { storage } from '../utils/storage';

export type MobileNotificationWsEvent =
  | {
      type: 'notification.created';
      notification: Notification;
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
    };

interface UseNotificationWebSocketOptions {
  enabled: boolean;
  onForceDisconnect?: () => void;
}

const MAX_BACKOFF_MS = 30000;

export function useNotificationWebSocket({
  enabled,
  onForceDisconnect,
}: UseNotificationWebSocketOptions) {
  const queryClient = useQueryClient();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);
  const authStoppedRef = useRef(false);
  const refreshAttemptedRef = useRef(false);
  const isMountedRef = useRef(true);
  const onForceDisconnectRef = useRef(onForceDisconnect);
  const connectRef = useRef<() => void>(() => {});

  useEffect(() => {
    onForceDisconnectRef.current = onForceDisconnect;
  }, [onForceDisconnect]);

  const clearTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const closeSocket = useCallback((ws: WebSocket | null) => {
    if (!ws) return;
    ws.onopen = null;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;
    if (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN) {
      try {
        ws.close(1000, 'Closing notification stream');
      } catch {
        // Ignore teardown errors
      }
    }
  }, []);

  const reconcileQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['farmer-dashboard-stats'] });
    queryClient.invalidateQueries({ queryKey: ['farmer-analytics-summary'] });
  }, [queryClient]);

  const handleEvent = useCallback(
    (event: MobileNotificationWsEvent) => {
      if (event.type === 'notification.created') {
        const incoming = event.notification;
        queryClient.setQueryData<Notification[]>(['notifications'], (prev = []) => {
          if (prev.some((n) => n.id === incoming.id)) {
            return prev;
          }
          return [incoming, ...prev];
        });
        queryClient.setQueryData<number>(['notifications-unread-count'], event.unread_count);

        const nType = incoming.notification_type?.toLowerCase();
        if (nType === 'order_update' || nType === 'payment_update' || nType === 'refund_update') {
          queryClient.invalidateQueries({ queryKey: ['orders'] });
          queryClient.invalidateQueries({ queryKey: ['farmer-dashboard-stats'] });
          queryClient.invalidateQueries({ queryKey: ['farmer-analytics-summary'] });
          if (incoming.data?.order_id) {
            queryClient.invalidateQueries({ queryKey: ['order', String(incoming.data.order_id)] });
          }
        } else if (nType === 'harvest_reminder' || nType === 'buyer_alert') {
          queryClient.invalidateQueries({ queryKey: ['farmer-crops'] });
        }
        return;
      }

      if (event.type === 'notification.read') {
        queryClient.setQueryData<Notification[]>(['notifications'], (prev = []) =>
          prev.map((n) => (n.id === event.notification_id ? { ...n, is_read: true } : n))
        );
        queryClient.setQueryData<number>(['notifications-unread-count'], event.unread_count);
        return;
      }

      if (event.type === 'notification.all_read') {
        queryClient.setQueryData<Notification[]>(['notifications'], (prev = []) =>
          prev.map((n) => ({ ...n, is_read: true }))
        );
        queryClient.setQueryData<number>(['notifications-unread-count'], event.unread_count);
      }
    },
    [queryClient]
  );

  const scheduleReconnect = useCallback(() => {
    if (!isMountedRef.current || !enabled || authStoppedRef.current) return;
    clearTimer();
    const delay = Math.min(1000 * Math.pow(2, retryCountRef.current), MAX_BACKOFF_MS);
    retryCountRef.current += 1;
    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      connectRef.current();
    }, delay);
  }, [clearTimer, enabled]);

  const connect = useCallback(async () => {
    if (!isMountedRef.current || !enabled || authStoppedRef.current) return;
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const token = await storage.getToken();
    if (!token || !isMountedRef.current || !enabled) return;

    const wsUrl = getNotificationsWsUrl(token);
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isMountedRef.current) {
          closeSocket(ws);
          return;
        }
        const wasReconnect = retryCountRef.current > 0;
        retryCountRef.current = 0;
        refreshAttemptedRef.current = false;
        if (wasReconnect) {
          reconcileQueries();
        }
      };

      ws.onmessage = (msg) => {
        try {
          const data = JSON.parse(msg.data) as MobileNotificationWsEvent;
          if (data.type === 'auth.force_disconnect') {
            authStoppedRef.current = true;
            clearTimer();
            closeSocket(ws);
            wsRef.current = null;
            onForceDisconnectRef.current?.();
            return;
          }
          handleEvent(data);
        } catch (err) {
          console.log('[NotificationWS] Parse notice:', err);
        }
      };

      ws.onerror = () => {
        // Reconnect and 4001 recovery handled in onclose
      };

      ws.onclose = async (closeEvent) => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (!isMountedRef.current || !enabled || authStoppedRef.current || closeEvent.code === 1000) {
          return;
        }

        if (closeEvent.code === 4001) {
          if (refreshAttemptedRef.current) {
            authStoppedRef.current = true;
            return;
          }
          refreshAttemptedRef.current = true;
          const freshToken = await refreshMobileAccessToken();
          if (freshToken && isMountedRef.current && enabled && !authStoppedRef.current) {
            connectRef.current();
          } else {
            authStoppedRef.current = true;
          }
          return;
        }

        scheduleReconnect();
      };
    } catch (err) {
      console.log('[NotificationWS] Initialization notice:', err);
      scheduleReconnect();
    }
  }, [clearTimer, closeSocket, enabled, handleEvent, reconcileQueries, scheduleReconnect]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    isMountedRef.current = true;
    authStoppedRef.current = false;
    refreshAttemptedRef.current = false;
    retryCountRef.current = 0;

    if (enabled) {
      connect();
    } else {
      clearTimer();
      closeSocket(wsRef.current);
      wsRef.current = null;
    }

    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active' && enabled && !authStoppedRef.current) {
        reconcileQueries();
        if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
          connectRef.current();
        }
      }
    });

    return () => {
      isMountedRef.current = false;
      appStateSub.remove();
      clearTimer();
      closeSocket(wsRef.current);
      wsRef.current = null;
    };
  }, [clearTimer, closeSocket, connect, enabled, reconcileQueries]);
}
