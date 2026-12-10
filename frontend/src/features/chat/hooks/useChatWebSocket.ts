import { useCallback, useEffect, useRef, useState } from 'react';
import { WS_BASE_URL } from '@/config/env';
import type { ChatMessage } from '../services/chatService';

export interface WsEventData {
  type: string;
  conversation_id?: number;
  message?: ChatMessage;
  user_id?: number;
  username?: string;
  is_typing?: boolean;
  status?: string;
  message_id?: number;
  reaction?: string;
  delete_for_everyone?: boolean;
  content?: string;
}

export interface UseChatWebSocketOptions {
  enabled: boolean;
  onEvent: (data: WsEventData) => void;
}

export interface UseChatWebSocketReturn {
  isConnected: boolean;
  sendPayload: (payload: Record<string, unknown>) => boolean;
}

/**
 * Manages the global Farmket chat WebSocket connection with safe handshake teardown
 * and automatic 3-second reconnect backoff on unexpected disconnections.
 */
export function useChatWebSocket({
  enabled,
  onEvent,
}: UseChatWebSocketOptions): UseChatWebSocketReturn {
  const [isConnected, setIsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isUnmountedRef = useRef(false);
  const onEventRef = useRef(onEvent);
  const connectRef = useRef<() => void>(() => {});

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const safelyCloseWs = useCallback((ws: WebSocket | null) => {
    if (!ws) return;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;

    if (ws.readyState === WebSocket.CONNECTING) {
      ws.onopen = () => {
        try {
          ws.close(1000, 'Component unmounted during handshake');
        } catch {
          // Ignore already-closing socket errors.
        }
      };
    } else if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.close(1000, 'Normal clean closure');
      } catch {
        // Ignore already-closing socket errors.
      }
    }
  }, []);

  const connect = useCallback(() => {
    if (!enabled || isUnmountedRef.current) return;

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
      const ws = new WebSocket(`${WS_BASE_URL}/ws/chat/global/?token=${token}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isUnmountedRef.current) {
          safelyCloseWs(ws);
          return;
        }
        setIsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as WsEventData;
          onEventRef.current(data);
        } catch (err) {
          console.error('Failed to parse WebSocket message', err);
        }
      };

      ws.onclose = (event) => {
        setIsConnected(false);
        wsRef.current = null;

        if (isUnmountedRef.current || event.code === 1000 || event.code === 4001 || !enabled) {
          return;
        }

        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
        }
        reconnectTimerRef.current = setTimeout(() => {
          if (!isUnmountedRef.current && enabled) {
            connectRef.current();
          }
        }, 3000);
      };

      ws.onerror = () => {
        setIsConnected(false);
      };
    } catch (err) {
      console.error('WebSocket initialisation error:', err);
      void Promise.resolve().then(() => setIsConnected(false));
    }
  }, [enabled, safelyCloseWs]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    if (!enabled) {
      safelyCloseWs(wsRef.current);
      wsRef.current = null;
      return;
    }

    isUnmountedRef.current = false;
    connect();

    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      safelyCloseWs(wsRef.current);
      wsRef.current = null;
    };
  }, [connect, enabled, safelyCloseWs]);

  const sendPayload = useCallback((payload: Record<string, unknown>): boolean => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  return {
    isConnected: enabled ? isConnected : false,
    sendPayload,
  };
}
