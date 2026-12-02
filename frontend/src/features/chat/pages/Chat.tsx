/* eslint-disable react-hooks/set-state-in-effect */
import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSEO } from '@/hooks';
import { chatService, type Conversation, type ChatMessage, type ChatUser } from '@/features/chat';
import { useAuth } from '@/features/auth';
import { WS_BASE_URL } from '@/config/env';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { cn } from '@/lib/utils/cn';

interface WsEventData {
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

import { ChatSidebar } from '../components/ChatSidebar';
import { MessageBubble } from '../components/MessageBubble';
import { ChatInput } from '../components/ChatInput';
import { ChatAvatar } from '../components/ChatAvatar';
import { NewChatModal } from '../components/NewChatModal';
import {
  findConversationById,
  findDirectConversationWithUser,
  parseChatDeepLink,
} from '../utils/deepLink';
import { Badge, Button, EmptyState, Icon, IconButton, Skeleton } from '@/components/ui';

export const Chat: React.FC = () => {
  useSEO({
    title: 'Direct Messages | Farmket',
    description: 'Chat directly with local farmers and buyers on Farmket.',
  });

  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingConv, setLoadingConv] = useState(true);
  const [convFetchError, setConvFetchError] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [typingUser, setTypingUser] = useState<{ id: number; name: string } | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Set<number>>(new Set());
  const [isWsConnected, setIsWsConnected] = useState(false);
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);
  const [isScrolledUp, setIsScrolledUp] = useState(false);

  useEffect(() => {
    if (!showInfoDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInfoDrawer(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showInfoDrawer]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedRef = useRef<number | null>(null);

  useEffect(() => {
    selectedRef.current = selected?.id ?? null;
  }, [selected]);

  // ── Fetch Conversations ───────────────────────────────────────────────────
  const applyFetchedConversations = useCallback((list: Conversation[]) => {
    setConversations(list);
    setOnlineUsers((prev) => {
      const next = new Set(prev);
      list.forEach((c) => {
        c.participants_details?.forEach((p) => {
          if (p.is_online) next.add(p.id);
        });
      });
      return next;
    });
  }, []);

  const fetchConversations = useCallback(async () => {
    try {
      const data = await chatService.getConversations();
      const list = data || [];
      setConvFetchError(false);
      applyFetchedConversations(list);
      return list;
    } catch {
      setConvFetchError(true);
      toast.error('Failed to load conversations');
      return null;
    } finally {
      setLoadingConv(false);
    }
  }, [applyFetchedConversations]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Refs prevent duplicate requests under StrictMode and track Back/Forward history transitions
  const inFlightUserReqRef = useRef<{ userId: number; promise: Promise<Conversation> } | null>(null);
  const inFlightRefreshRef = useRef<{ key: string; promise: Promise<Conversation[] | null> } | null>(null);
  const resolvedOutcomeRef = useRef<Set<string>>(new Set());
  const prevDeepLinkKindRef = useRef<'none' | 'conversation' | 'user' | 'invalid'>('none');

  const deepLinkIntent = useMemo(
    () => parseChatDeepLink(searchParams, location.state),
    [searchParams, location.state]
  );

  // ── Synchronize Deep-Links (?conversation=, ?user=, location.state?.userId) ─
  useEffect(() => {
    const prevKind = prevDeepLinkKindRef.current;

    if (deepLinkIntent.kind === 'none') {
      resolvedOutcomeRef.current.clear();
      prevDeepLinkKindRef.current = 'none';
      // When Browser Back pops from `/messages?conversation=X` to `/messages`, clear active thread
      if (!loadingConv && prevKind !== 'none' && selectedRef.current !== null) {
        setSelected(null);
      }
      return;
    }

    prevDeepLinkKindRef.current = deepLinkIntent.kind;

    if (deepLinkIntent.kind === 'invalid') {
      if (!resolvedOutcomeRef.current.has(deepLinkIntent.key)) {
        resolvedOutcomeRef.current.add(deepLinkIntent.key);
        toast.error(
          deepLinkIntent.target === 'conversation'
            ? 'Invalid conversation link.'
            : 'Invalid user link for messaging.'
        );
      }
      navigate(location.pathname, { replace: true, state: {} });
      return;
    }

    // Do not clear URL parameters or resolve deep-links before initial conversations finish loading
    if (loadingConv) return;

    let isActive = true;

    const selectAndSyncConversation = (conv: Conversation, replaceUrl: boolean) => {
      setConversations((prev) => (prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]));
      if (selectedRef.current !== conv.id) {
        setSelected(conv);
      }
      if (replaceUrl) {
        const nextSearch = `?conversation=${conv.id}`;
        if (location.search !== nextSearch || location.state) {
          navigate(`${location.pathname}${nextSearch}`, { replace: true, state: {} });
        }
      }
    };

    if (deepLinkIntent.kind === 'conversation') {
      const existing = findConversationById(conversations, deepLinkIntent.conversationId);
      if (existing) {
        selectAndSyncConversation(existing, false);
        return () => {
          isActive = false;
        };
      }

      if (convFetchError) {
        return () => {
          isActive = false;
        };
      }

      if (resolvedOutcomeRef.current.has(deepLinkIntent.key)) {
        navigate(location.pathname, { replace: true, state: {} });
        return () => {
          isActive = false;
        };
      }

      if (
        !inFlightRefreshRef.current ||
        inFlightRefreshRef.current.key !== deepLinkIntent.key
      ) {
        const promise = chatService
          .getConversations()
          .then((fresh) => {
            const list = fresh || [];
            applyFetchedConversations(list);
            return list;
          })
          .catch(() => null);
        inFlightRefreshRef.current = { key: deepLinkIntent.key, promise };
      }

      inFlightRefreshRef.current.promise.then((freshList) => {
        if (inFlightRefreshRef.current?.key === deepLinkIntent.key) {
          inFlightRefreshRef.current = null;
        }
        resolvedOutcomeRef.current.add(deepLinkIntent.key);
        if (!isActive) return;

        if (!freshList) {
          toast.error('Failed to load conversation');
          return;
        }

        const matched = findConversationById(freshList, deepLinkIntent.conversationId);
        if (matched) {
          selectAndSyncConversation(matched, false);
        } else {
          toast.error('Conversation not found or unavailable.');
          navigate(location.pathname, { replace: true, state: {} });
        }
      });

      return () => {
        isActive = false;
      };
    }

    // deepLinkIntent.kind === 'user' (?user=USER_ID or location.state?.userId)
    const targetUserId = deepLinkIntent.userId;

    if (user?.id && targetUserId === user.id) {
      if (!resolvedOutcomeRef.current.has(deepLinkIntent.key)) {
        resolvedOutcomeRef.current.add(deepLinkIntent.key);
        toast.info('Select another marketplace user to start a conversation.');
      }
      navigate(location.pathname, { replace: true, state: {} });
      return;
    }

    const existingDirect = findDirectConversationWithUser(conversations, targetUserId);
    if (existingDirect) {
      selectAndSyncConversation(existingDirect, true);
      return () => {
        isActive = false;
      };
    }

    if (resolvedOutcomeRef.current.has(deepLinkIntent.key)) {
      navigate(location.pathname, { replace: true, state: {} });
      return () => {
        isActive = false;
      };
    }

    if (!inFlightUserReqRef.current || inFlightUserReqRef.current.userId !== targetUserId) {
      inFlightUserReqRef.current = {
        userId: targetUserId,
        promise: chatService.getOrCreateConversation(targetUserId),
      };
    }

    inFlightUserReqRef.current.promise
      .then((conv) => {
        if (inFlightUserReqRef.current?.userId === targetUserId) {
          inFlightUserReqRef.current = null;
        }
        if (!isActive) return;
        selectAndSyncConversation(conv, true);
      })
      .catch(() => {
        if (inFlightUserReqRef.current?.userId === targetUserId) {
          inFlightUserReqRef.current = null;
        }
        resolvedOutcomeRef.current.add(deepLinkIntent.key);
        if (!isActive) return;
        toast.error('Failed to open chat with this user');
        navigate(location.pathname, { replace: true, state: {} });
      });

    return () => {
      isActive = false;
    };
  }, [
    deepLinkIntent,
    loadingConv,
    convFetchError,
    conversations,
    user?.id,
    location.pathname,
    location.search,
    location.state,
    navigate,
    applyFetchedConversations,
  ]);

  // ── WebSocket Event Dispatcher ─────────────────────────────────────────────
  const handleWsEvent = useCallback(
    (data: WsEventData) => {
      switch (data.type) {
        case 'chat_message':
          if (data.message && selectedRef.current === data.conversation_id) {
            const incomingMsg = data.message;
            setMessages((prev) => {
              if (prev.some((m) => m.id === incomingMsg.id)) return prev;
              return [...prev, incomingMsg];
            });
            // Mark read if active
            if (data.conversation_id) {
              chatService.markAsRead(data.conversation_id);
            }
          }
          if (data.message) {
            const incomingMsg = data.message;
            setConversations((prev) =>
              prev.map((c) =>
                c.id === data.conversation_id
                  ? {
                      ...c,
                      last_message: incomingMsg,
                      unread_count:
                        selectedRef.current === c.id ? 0 : (c.unread_count || 0) + 1,
                    }
                  : c
              )
            );
          }
          break;

        case 'typing_status':
          if (data.user_id !== user?.id && data.conversation_id === selectedRef.current) {
            setTypingUser(
              data.is_typing && data.user_id && data.username
                ? { id: data.user_id, name: data.username }
                : null
            );
          }
          break;

        case 'user_status':
          if (data.user_id) {
            const targetId = data.user_id;
            setOnlineUsers((prev) => {
              const next = new Set(prev);
              if (data.status === 'online') next.add(targetId);
              else next.delete(targetId);
              return next;
            });
          }
          break;

        case 'message_read':
          if (data.conversation_id === selectedRef.current) {
            setMessages((prev) =>
              prev.map((m) => (m.id === data.message_id ? { ...m, is_read: true } : m))
            );
          }
          break;

        case 'message_reaction':
          if (data.conversation_id === selectedRef.current && data.user_id && data.reaction) {
            const reactionUserId = data.user_id;
            const reactionEmoji = data.reaction;
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== data.message_id) return m;
                const existing = m.reactions || [];
                const filtered = existing.filter((r) => r.user !== reactionUserId);
                return {
                  ...m,
                  reactions: [
                    ...filtered,
                    {
                      id: Date.now(),
                      message: m.id,
                      user: reactionUserId,
                      reaction: reactionEmoji,
                    },
                  ],
                };
              })
            );
          }
          break;

        case 'message_deleted':
          if (data.conversation_id === selectedRef.current) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === data.message_id
                  ? {
                      ...m,
                      is_deleted: true,
                      deleted_for_everyone: Boolean(data.delete_for_everyone),
                    }
                  : m
              )
            );
          }
          break;

        case 'message_edited':
          if (data.conversation_id === selectedRef.current && data.content) {
            const editedContent = data.content;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === data.message_id ? { ...m, content: editedContent, is_edited: true } : m
              )
            );
          }
          break;
      }
    },
    [user?.id]
  );

  // ── Setup WebSocket Connection ─────────────────────────────────────────────
  const isUnmountedRef = useRef(false);
  const handleWsEventRef = useRef<(data: WsEventData) => void>(handleWsEvent);
  const setupWebSocketRef = useRef<() => void>(() => {});

  useEffect(() => {
    handleWsEventRef.current = handleWsEvent;
  }, [handleWsEvent]);

  // Safely closes a WebSocket without triggering Chrome's "closed before established" error
  const safelyCloseWs = useCallback((ws: WebSocket | null) => {
    if (!ws) return;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;

    if (ws.readyState === WebSocket.CONNECTING) {
      // Defer closing until after the handshake finishes so the browser does not log an error
      ws.onopen = () => {
        try {
          ws.close(1000, 'Component unmounted during handshake');
        } catch {
          // ignore
        }
      };
    } else if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.close(1000, 'Normal clean closure');
      } catch {
        // ignore
      }
    }
  }, []);

  const setupWebSocket = useCallback(() => {
    if (isUnmountedRef.current) return;

    // Do not reconnect if already open or in the middle of connecting
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const token = localStorage.getItem('access_token');
    if (!token) return;

    // Safely clear any previous socket
    if (wsRef.current) {
      safelyCloseWs(wsRef.current);
      wsRef.current = null;
    }

    try {
      const wsUrl = `${WS_BASE_URL}/ws/chat/global/?token=${token}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isUnmountedRef.current) {
          safelyCloseWs(ws);
          return;
        }
        setIsWsConnected(true);
      };

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          handleWsEventRef.current(data);
        } catch (err) {
          console.error('Failed to parse WebSocket message', err);
        }
      };

      ws.onclose = (event) => {
        setIsWsConnected(false);
        wsRef.current = null;

        // Do not attempt reconnect if component unmounted or clean exit
        if (isUnmountedRef.current || event.code === 1000) {
          return;
        }

        // Attempt reconnection after 3 seconds
        if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = setTimeout(() => {
          if (!isUnmountedRef.current) {
            setupWebSocketRef.current();
          }
        }, 3000);
      };

      ws.onerror = () => {
        setIsWsConnected(false);
      };
    } catch (e) {
      console.error('WebSocket initialisation error:', e);
      setIsWsConnected(false);
    }
  }, [safelyCloseWs]);

  useEffect(() => {
    setupWebSocketRef.current = setupWebSocket;
  }, [setupWebSocket]);

  useEffect(() => {
    isUnmountedRef.current = false;
    setupWebSocket();

    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      safelyCloseWs(wsRef.current);
      wsRef.current = null;
    };
  }, [setupWebSocket, safelyCloseWs]);

  // ── Load Messages on Conversation Selection ────────────────────────────────
  useEffect(() => {
    if (!selected) return;

    setMessages([]);
    setLoadingMsgs(true);
    setReplyingTo(null);
    setEditingMessage(null);
    setShowInfoDrawer(false);

    chatService
      .getMessages(selected.id)
      .then((data) => setMessages(data || []))
      .catch(() => toast.error('Error loading messages'))
      .finally(() => setLoadingMsgs(false));

    chatService.markAsRead(selected.id).then(() => {
      setConversations((prev) =>
        prev.map((c) => (c.id === selected.id ? { ...c, unread_count: 0 } : c))
      );
    });
  }, [selected]);

  // ── Scroll to Bottom Handling ──────────────────────────────────────────────
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior,
      });
      setIsScrolledUp(false);
    }
  };

  useEffect(() => {
    if (!isScrolledUp) {
      scrollToBottom('auto');
    }
  }, [messages, typingUser, isScrolledUp]);

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
      const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);
      setIsScrolledUp(distanceFromBottom > 150);
    }
  };

  // ── Send Message ───────────────────────────────────────────────────────────
  const handleSendMessage = async (content: string) => {
    if (!selected) return;

    // Handle Edit Mode
    if (editingMessage) {
      try {
        const updated = await chatService.editMessage(editingMessage.id, content);
        setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'edit_message',
              conversation_id: selected.id,
              message_id: editingMessage.id,
              content,
            })
          );
        }
        setEditingMessage(null);
      } catch {
        toast.error('Failed to update message');
      }
      return;
    }

    setSending(true);
    try {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'chat_message',
            conversation_id: selected.id,
            message: content,
            reply_to: replyingTo?.id,
          })
        );
      } else {
        const msg = await chatService.sendMessage(selected.id, content, replyingTo?.id);
        setMessages((prev) => [...prev, msg]);
      }
      setReplyingTo(null);
    } catch {
      toast.error('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  // ── Send File Attachment ───────────────────────────────────────────────────
  const handleSendFile = async (
    file: File,
    type: 'image' | 'video' | 'audio' | 'document'
  ) => {
    if (!selected) return;
    setSending(true);
    try {
      const msg = await chatService.sendMedia(selected.id, file, type);
      setMessages((prev) => [...prev, msg]);
      toast.success('Media shared successfully');
    } catch {
      toast.error('Media upload failed');
    } finally {
      setSending(false);
    }
  };

  // ── Reactions & Actions ────────────────────────────────────────────────────
  const handleReact = (msgId: number, emoji: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'message_reaction',
          conversation_id: selected?.id,
          message_id: msgId,
          reaction: emoji,
        })
      );
    } else {
      chatService.reactToMessage(msgId, emoji);
    }

    // Optimistic UI update
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        const existing = m.reactions || [];
        const hasReacted = existing.some((r) => r.user === user?.id && r.reaction === emoji);
        const filtered = existing.filter((r) => !(r.user === user?.id && r.reaction === emoji));
        if (hasReacted) return { ...m, reactions: filtered };
        return {
          ...m,
          reactions: [
            ...filtered,
            { id: Date.now(), message: m.id, user: user?.id || 0, reaction: emoji },
          ],
        };
      })
    );
  };

  const handleDelete = (msgId: number) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'delete_message',
          conversation_id: selected?.id,
          message_id: msgId,
          delete_for_everyone: true,
        })
      );
    } else {
      chatService.deleteMessage(msgId);
    }
    // Optimistic delete
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, is_deleted: true, deleted_for_everyone: true } : m
      )
    );
  };

  const handleSelectConversation = useCallback(
    (conv: Conversation) => {
      setSelected(conv);
      if (searchParams.get('conversation') !== String(conv.id)) {
        setSearchParams({ conversation: String(conv.id) });
      }
    },
    [searchParams, setSearchParams]
  );

  const handleClearSelection = useCallback(() => {
    setSelected(null);
    if (searchParams.has('conversation') || searchParams.has('user')) {
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const handleStartNewChat = async (targetUser: ChatUser) => {
    setIsNewChatOpen(false);
    try {
      const conv = await chatService.getOrCreateConversation(targetUser.id);
      setConversations((prev) => {
        if (prev.some((c) => c.id === conv.id)) return prev;
        return [conv, ...prev];
      });
      handleSelectConversation(conv);
    } catch {
      toast.error('Failed to start conversation');
    }
  };

  const handleTypingEmission = (isTyping: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && selected) {
      wsRef.current.send(
        JSON.stringify({
          type: 'typing_status',
          conversation_id: selected.id,
          is_typing: isTyping,
        })
      );
    }
  };

  // ── Filtered Conversations ─────────────────────────────────────────────────
  const filteredConversations = conversations.filter((c) => {
    const other = c.participants_details?.find((p) => p.id !== user?.id);
    const name = c.is_group ? c.group_name : other?.full_name || other?.username || '';
    return name.toLowerCase().includes(sidebarSearch.toLowerCase());
  });

  // ── Group Messages by Date ─────────────────────────────────────────────────
  const groupedMessages = messages.reduce<
    { date: string; displayDate: string; msgs: ChatMessage[] }[]
  >((acc, msg) => {
    const dateObj = new Date(msg.created_at);
    const dateKey = dateObj.toDateString();
    const today = new Date().toDateString();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    let displayDate = dateObj.toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    if (dateKey === today) displayDate = 'Today';
    else if (dateKey === yesterday.toDateString()) displayDate = 'Yesterday';

    if (!acc.length || acc[acc.length - 1].date !== dateKey) {
      acc.push({ date: dateKey, displayDate, msgs: [msg] });
    } else {
      acc[acc.length - 1].msgs.push(msg);
    }
    return acc;
  }, []);

  const otherParticipant = selected?.participants_details?.find((p) => p.id !== user?.id);
  const participantName = selected?.is_group
    ? selected.group_name
    : otherParticipant?.full_name || otherParticipant?.username || 'Farmket User';
  const participantAvatar = selected?.is_group
    ? selected.group_icon_url
    : otherParticipant?.profile_picture;
  const isParticipantOnline = otherParticipant ? onlineUsers.has(otherParticipant.id) : false;
  const isParticipantFarmer = otherParticipant?.user_type === 'farmer';

  // Shared media files in this conversation
  const sharedMediaMessages = messages.filter((m) =>
    ['image', 'document', 'video'].includes(m.message_type) && m.file_url
  );

  return (
    <div className="h-full w-full flex flex-col relative overflow-hidden bg-surface">
      {/* Offline / Reconnecting Banner */}
      {!isWsConnected && (
        <div
          role="status"
          style={{ font: 'var(--type-caption)', fontWeight: 500 }}
          className="shrink-0 bg-warning-container text-warning border-b border-outline-variant py-1.5 px-4 flex items-center justify-center gap-2"
        >
          <Icon name="wifi_off" size="sm" />
          <span>Real-time link reconnecting. Messages will sync automatically.</span>
        </div>
      )}

      <div className="w-full flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sidebar */}
        <div
          className={cn(
            'w-full min-[840px]:w-[256px] min-[1200px]:w-[340px] shrink-0 bg-surface-container transition-colors z-10',
            selected ? 'hidden min-[840px]:block' : 'block'
          )}
        >
          <ChatSidebar
            loading={loadingConv}
            conversations={filteredConversations}
            selectedId={selected?.id}
            onSelect={handleSelectConversation}
            search={sidebarSearch}
            onSearchChange={setSidebarSearch}
            onStartNewChat={() => setIsNewChatOpen(true)}
            currentUserId={user?.id}
            onlineUsers={onlineUsers}
          />
        </div>

        {/* Right Chat Thread Area */}
        <div
          className={cn(
            'flex-1 flex flex-col min-w-0 min-h-0 bg-background relative',
            !selected ? 'hidden min-[840px]:flex' : 'flex'
          )}
        >
          {selected ? (
            <>
              {/* Active Conversation Top Bar */}
              <div className="min-h-[var(--size-topbar-h)] py-2 shrink-0 bg-surface border-b border-outline-variant px-4 min-[600px]:px-6 flex items-center justify-between gap-3 z-10 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  {/* Compact & Medium Back Button */}
                  <IconButton
                    icon="arrow_back"
                    onClick={handleClearSelection}
                    className="min-[840px]:hidden -ml-2 shrink-0"
                    title="Back to conversations"
                    aria-label="Back to conversations"
                  />

                  <ChatAvatar
                    name={participantName}
                    src={participantAvatar}
                    size={40}
                    online={isParticipantOnline}
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3
                        style={{ font: 'var(--type-subtitle)', fontWeight: 500 }}
                        className="text-on-surface truncate"
                      >
                        {participantName}
                      </h3>
                      {otherParticipant?.user_type && (
                        <Badge
                          variant={isParticipantFarmer ? 'brand' : 'default'}
                          size="sm"
                          autoIcon={false}
                          className="capitalize hidden min-[600px]:inline-flex"
                        >
                          {isParticipantFarmer ? 'Farmer' : otherParticipant.user_type}
                        </Badge>
                      )}
                    </div>

                    <p
                      style={{ font: 'var(--type-caption)' }}
                      className="text-on-surface-variant flex items-center gap-1.5 mt-0.5"
                    >
                      {typingUser ? (
                        <span className="text-primary font-medium">
                          {typingUser.name} is typing...
                        </span>
                      ) : isParticipantOnline ? (
                        <>
                          <span
                            className="h-2 w-2 rounded-full bg-success inline-block shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-success font-medium">Active now</span>
                        </>
                      ) : (
                        <span>Offline</span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Right Top Header Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  <IconButton
                    icon="info"
                    selected={showInfoDrawer}
                    onClick={() => setShowInfoDrawer((v) => !v)}
                    title="Conversation info"
                    aria-label="Conversation info"
                  />
                </div>
              </div>

              {/* Messages Scrollable Viewport */}
              <div
                ref={scrollRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto p-4 min-[600px]:p-6 space-y-5 custom-scrollbar relative bg-background"
              >
                {loadingMsgs ? (
                  <div className="space-y-4 py-4">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div
                        key={i}
                        className={cn(
                          'flex items-end gap-2',
                          i % 2 === 0 ? 'justify-end' : 'justify-start'
                        )}
                      >
                        {i % 2 !== 0 && (
                          <Skeleton rounded="full" className="h-8 w-8 shrink-0" />
                        )}
                        <Skeleton
                          rounded="2xl"
                          className={cn(
                            'h-14',
                            i % 2 === 0 ? 'w-48' : 'w-64'
                          )}
                        />
                      </div>
                    ))}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full py-8">
                    <EmptyState
                      icon={<Icon name="chat" className="w-10 h-10" />}
                      iconVariant="brand"
                      title={`Start your discussion with ${participantName}`}
                      description="Send a message, ask about crop harvest timelines, check organic certifications, or agree on delivery logistics."
                      className="border-0 bg-transparent max-w-sm"
                    />
                  </div>
                ) : (
                  groupedMessages.map((group) => (
                    <div key={group.date} className="space-y-4">
                      {/* Date Separator */}
                      <div className="flex justify-center my-3 select-none">
                        <span
                          style={{ font: 'var(--type-caption)', fontWeight: 500 }}
                          className="px-3 py-1 bg-surface-container border border-outline-variant rounded-full text-on-surface-variant"
                        >
                          {group.displayDate}
                        </span>
                      </div>

                      {/* Messages within this date */}
                      {group.msgs.map((msg: ChatMessage, idx: number) => {
                        const prevMsg = group.msgs[idx - 1];
                        const showAvatar = !prevMsg || prevMsg.sender !== msg.sender;
                        return (
                          <MessageBubble
                            key={msg.id}
                            msg={msg}
                            isMe={msg.sender === user?.id}
                            showAvatar={showAvatar}
                            currentUserId={user?.id}
                            onReply={setReplyingTo}
                            onReact={handleReact}
                            onEdit={(m) => setEditingMessage(m)}
                            onDelete={handleDelete}
                          />
                        );
                      })}
                    </div>
                  ))
                )}

                {/* Live Typing Indicator */}
                {typingUser && (
                  <div className="flex items-center gap-2 ml-10 py-1">
                    <div className="flex gap-1 items-center bg-surface-container px-3 py-1.5 rounded-full border border-outline-variant shadow-e1">
                      <span
                        className={cn(
                          'w-1.5 h-1.5 bg-primary rounded-full',
                          !shouldReduceMotion && 'animate-bounce'
                        )}
                        style={{ animationDelay: '0ms' }}
                      />
                      <span
                        className={cn(
                          'w-1.5 h-1.5 bg-primary rounded-full',
                          !shouldReduceMotion && 'animate-bounce'
                        )}
                        style={{ animationDelay: '150ms' }}
                      />
                      <span
                        className={cn(
                          'w-1.5 h-1.5 bg-primary rounded-full',
                          !shouldReduceMotion && 'animate-bounce'
                        )}
                        style={{ animationDelay: '300ms' }}
                      />
                      <span
                        style={{ font: 'var(--type-caption)', fontWeight: 500 }}
                        className="text-on-surface ml-1"
                      >
                        {typingUser.name} is typing
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Scroll to Bottom Button */}
              <div className="absolute bottom-24 right-6 z-20">
                <AnimatePresence>
                  {isScrolledUp && (
                    <motion.button
                      type="button"
                      initial={
                        shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.9 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.9 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
                      onClick={() => scrollToBottom('smooth')}
                      style={{ font: 'var(--type-label)' }}
                      className="h-[var(--size-control-h)] px-3.5 rounded-full bg-surface-container border border-outline-variant shadow-e2 text-on-surface flex items-center gap-1.5 state focus-ring touch-target cursor-pointer"
                      aria-label="Scroll to bottom"
                    >
                      <Icon name="expand_more" size="sm" className="text-primary" />
                      <span className="hidden min-[600px]:inline">Latest</span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>

              {/* Input Area */}
              <div className="shrink-0 bg-surface p-3 min-[600px]:p-4 border-t border-outline-variant transition-colors">
                <ChatInput
                  sending={sending}
                  onSend={handleSendMessage}
                  onSendFile={handleSendFile}
                  replyTo={
                    replyingTo
                      ? {
                          id: replyingTo.id,
                          content: replyingTo.content,
                          sender_name: replyingTo.sender_details?.full_name || 'User',
                        }
                      : null
                  }
                  editingMessage={
                    editingMessage
                      ? { id: editingMessage.id, content: editingMessage.content }
                      : null
                  }
                  onCancelReply={() => setReplyingTo(null)}
                  onCancelEdit={() => setEditingMessage(null)}
                  onTyping={handleTypingEmission}
                />
              </div>
            </>
          ) : (
            /* Empty State: No conversation selected (Expanded >=840px) */
            <div className="flex-1 flex items-center justify-center p-8 bg-background">
              <EmptyState
                icon={<Icon name="eco" className="w-12 h-12" />}
                iconVariant="brand"
                title="Fresh Harvest Direct Messages"
                description="Connect directly with certified farmers and verified buyers. Negotiate harvest schedules, pre-booking reservations, or discuss organic produce specs."
                action={{
                  label: 'Start a New Conversation',
                  onClick: () => setIsNewChatOpen(true),
                  icon: <Icon name="add" size="sm" />,
                }}
                size="lg"
                className="border-0 bg-transparent max-w-md"
              />
            </div>
          )}

          {/* Slide-over Profile Info Drawer */}
          <AnimatePresence>
            {showInfoDrawer && selected && otherParticipant && (
              <div className="absolute top-0 right-0 bottom-0 w-full min-[600px]:w-80 min-[1200px]:w-96 z-20 flex">
                <motion.aside
                  aria-label="Conversation details"
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: 300 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 300 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: 'easeOut' }}
                  className="h-full w-full bg-surface border-l border-outline-variant shadow-e3 flex flex-col overflow-y-auto custom-scrollbar"
                >
                  {/* Drawer Header */}
                  <div className="px-4 py-3 border-b border-outline-variant flex items-center justify-between">
                    <h4
                      style={{ font: 'var(--type-subtitle)', fontWeight: 500 }}
                      className="text-on-surface"
                    >
                      Conversation Details
                    </h4>
                    <IconButton
                      icon="close"
                      onClick={() => setShowInfoDrawer(false)}
                      aria-label="Close details"
                    />
                  </div>

                  {/* Profile Card */}
                  <div className="p-6 text-center border-b border-outline-variant space-y-3">
                    <div className="flex justify-center">
                      <ChatAvatar
                        name={participantName}
                        src={participantAvatar}
                        size={72}
                        online={isParticipantOnline}
                      />
                    </div>
                    <div>
                      <h3
                        style={{ font: 'var(--type-subtitle)', fontWeight: 600 }}
                        className="text-on-surface"
                      >
                        {participantName}
                      </h3>
                      <p
                        style={{ font: 'var(--type-caption)' }}
                        className="text-on-surface-variant"
                      >
                        @{otherParticipant.username}
                      </p>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      <Badge
                        variant={isParticipantFarmer ? 'brand' : 'default'}
                        size="sm"
                        autoIcon={false}
                        className="capitalize"
                      >
                        {isParticipantFarmer
                          ? 'Farmer'
                          : otherParticipant.user_type || 'Buyer'}
                      </Badge>
                    </div>

                    {isParticipantFarmer && otherParticipant.id && (
                      <Button
                        type="button"
                        variant="tonal"
                        size="sm"
                        fullWidth
                        onClick={() => navigate(`/farmers/${otherParticipant.id}`)}
                        leftIcon={<Icon name="north_east" size="sm" />}
                        className="mt-3"
                      >
                        Visit Farmer Storefront
                      </Button>
                    )}
                  </div>

                  {/* Shared Media Section */}
                  <div className="p-5 space-y-4">
                    <h5
                      style={{ font: 'var(--type-caption)', fontWeight: 600 }}
                      className="uppercase tracking-wider text-on-surface-variant"
                    >
                      Shared Media &amp; Documents ({sharedMediaMessages.length})
                    </h5>

                    {sharedMediaMessages.length === 0 ? (
                      <p
                        style={{ font: 'var(--type-caption)' }}
                        className="text-on-surface-variant italic"
                      >
                        No media shared in this chat yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {sharedMediaMessages.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            className="aspect-square rounded-[var(--radius-card)] bg-surface-container overflow-hidden border border-outline-variant relative group cursor-pointer focus-ring state"
                            onClick={() => window.open(m.file_url!, '_blank')}
                            aria-label={m.file_name || 'Open shared media'}
                          >
                            {m.message_type === 'image' ? (
                              <img
                                src={m.file_url!}
                                alt="media"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-on-surface-variant">
                                <Icon name="description" />
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.aside>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* New Conversation Modal */}
      <NewChatModal
        isOpen={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        onSelectUser={handleStartNewChat}
      />
    </div>
  );
};

export default Chat;
