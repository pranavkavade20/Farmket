import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AppIcon, EmptyState } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useSEO } from '@/hooks';
import { extractApiErrorMessage } from '@/lib/utils';
import { cn } from '@/lib/utils/cn';
import { ChatInfoDrawer } from '../components/ChatInfoDrawer';
import { ChatInput } from '../components/ChatInput';
import { ChatMessageList } from '../components/ChatMessageList';
import { ChatSidebar } from '../components/ChatSidebar';
import { ChatThreadHeader } from '../components/ChatThreadHeader';
import { NewChatModal } from '../components/NewChatModal';
import { useChatWebSocket, type WsEventData } from '../hooks/useChatWebSocket';
import {
  chatService,
  type ChatMessage,
  type ChatUser,
  type Conversation,
} from '../services/chatService';
import {
  applyDeletedMessage,
  applyEditedMessage,
  applyReactionToMessage,
  dedupeAppendMessage,
  filterConversationsByQuery,
  syncConversationLastMessageMutation,
  toggleUserReactionOnMessage,
  updateConversationLastMessage,
} from '../utils/chatHelpers';
import {
  findConversationById,
  findDirectConversationWithUser,
  parseChatDeepLink,
} from '../utils/deepLink';

interface MessagesCache {
  requestKey: string;
  items: ChatMessage[];
  error: string | null;
}

export const Chat: React.FC = () => {
  useSEO({
    title: 'Direct Messages | Farmket',
    description: 'Chat directly with local farmers and buyers on Farmket.',
  });

  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convRetryCount, setConvRetryCount] = useState(0);
  const [settledConvKey, setSettledConvKey] = useState('');
  const [convFetchError, setConvFetchError] = useState(false);

  const [msgsRetryCount, setMsgsRetryCount] = useState(0);
  const [msgsCache, setMsgsCache] = useState<MessagesCache>({
    requestKey: '',
    items: [],
    error: null,
  });

  const [sending, setSending] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [typingUser, setTypingUser] = useState<{ id: number; name: string } | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Set<number>>(new Set());
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);
  const [isScrolledUp, setIsScrolledUp] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inFlightUserReqRef = useRef<{
    userId: number;
    promise: Promise<Conversation>;
  } | null>(null);
  const inFlightRefreshRef = useRef<{
    key: string;
    promise: Promise<Conversation[] | null>;
  } | null>(null);
  const resolvedOutcomeRef = useRef<Set<string>>(new Set());

  const deepLinkIntent = useMemo(
    () => parseChatDeepLink(searchParams, location.state),
    [searchParams, location.state]
  );

  const selected = useMemo<Conversation | null>(() => {
    if (deepLinkIntent.kind !== 'conversation') return null;
    return findConversationById(conversations, deepLinkIntent.conversationId) ?? null;
  }, [conversations, deepLinkIntent]);

  const selectedId = selected?.id ?? null;
  const selectedIdRef = useRef<number | null>(selectedId);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const convRequestKey = `conv:${user?.id ?? 'guest'}:${convRetryCount}`;
  const loadingConv = settledConvKey !== convRequestKey;

  const msgsRequestKey = selectedId ? `${selectedId}:${msgsRetryCount}` : 'none';
  const loadingMsgs = Boolean(selectedId) && msgsCache.requestKey !== msgsRequestKey;
  const messages = useMemo(
    () => (selectedId && msgsCache.requestKey === msgsRequestKey ? msgsCache.items : []),
    [msgsCache.items, msgsCache.requestKey, msgsRequestKey, selectedId]
  );
  const msgsError =
    selectedId && msgsCache.requestKey === msgsRequestKey ? msgsCache.error : null;

  const updateActiveMessages = useCallback(
    (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
      setMsgsCache((prev) => {
        const baseItems = prev.requestKey === msgsRequestKey ? prev.items : [];
        return {
          requestKey: msgsRequestKey,
          items: updater(baseItems),
          error: null,
        };
      });
    },
    [msgsRequestKey]
  );

  const applyFetchedConversations = useCallback((list: Conversation[]) => {
    setConversations(list);
    setOnlineUsers((prev) => {
      const next = new Set(prev);
      list.forEach((conv) => {
        conv.participants_details?.forEach((participant) => {
          if (participant.is_online) {
            next.add(participant.id);
          }
        });
      });
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInbox = async () => {
      try {
        const data = await chatService.getConversations();
        if (cancelled) return;
        setConvFetchError(false);
        applyFetchedConversations(data || []);
      } catch {
        if (cancelled) return;
        setConvFetchError(true);
        toast.error('Failed to load conversations.');
      } finally {
        if (!cancelled) {
          setSettledConvKey(convRequestKey);
        }
      }
    };

    void loadInbox();
    return () => {
      cancelled = true;
    };
  }, [applyFetchedConversations, convRequestKey]);

  // Resolve incoming deep-link params (`?conversation=`, `?user=`, `location.state?.userId`).
  useEffect(() => {
    if (deepLinkIntent.kind === 'none') {
      resolvedOutcomeRef.current.clear();
      return;
    }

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

    if (loadingConv) return;

    let isActive = true;

    const ensureConversationInUrl = (conv: Conversation, replaceUrl: boolean) => {
      setConversations((prev) => (prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]));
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
        ensureConversationInUrl(existing, false);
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
          toast.error('Failed to load conversation.');
          return;
        }

        const matched = findConversationById(freshList, deepLinkIntent.conversationId);
        if (matched) {
          ensureConversationInUrl(matched, false);
        } else {
          toast.error('Conversation not found or unavailable.');
          navigate(location.pathname, { replace: true, state: {} });
        }
      });

      return () => {
        isActive = false;
      };
    }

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
      ensureConversationInUrl(existingDirect, true);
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
        ensureConversationInUrl(conv, true);
      })
      .catch(() => {
        if (inFlightUserReqRef.current?.userId === targetUserId) {
          inFlightUserReqRef.current = null;
        }
        resolvedOutcomeRef.current.add(deepLinkIntent.key);
        if (!isActive) return;
        toast.error('Failed to open chat with this user.');
        navigate(location.pathname, { replace: true, state: {} });
      });

    return () => {
      isActive = false;
    };
  }, [
    applyFetchedConversations,
    convFetchError,
    conversations,
    deepLinkIntent,
    loadingConv,
    location.pathname,
    location.search,
    location.state,
    navigate,
    user?.id,
  ]);

  const handleWsEvent = useCallback(
    (data: WsEventData) => {
      const activeConvId = selectedIdRef.current;

      switch (data.type) {
        case 'chat_message':
          if (data.message && data.conversation_id) {
            const incomingMsg = data.message;
            if (activeConvId === data.conversation_id) {
              updateActiveMessages((prev) => dedupeAppendMessage(prev, incomingMsg));
              void chatService.markAsRead(data.conversation_id);
            }
            setConversations((prev) =>
              updateConversationLastMessage(
                prev,
                data.conversation_id!,
                incomingMsg,
                activeConvId,
                true
              )
            );
          }
          break;

        case 'typing_status':
          if (data.user_id !== user?.id && data.conversation_id === activeConvId) {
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
          if (data.conversation_id === activeConvId) {
            updateActiveMessages((prev) =>
              prev.map((m) => (m.id === data.message_id ? { ...m, is_read: true } : m))
            );
          }
          break;

        case 'message_reaction':
          if (
            data.conversation_id === activeConvId &&
            data.message_id &&
            data.user_id &&
            data.reaction
          ) {
            updateActiveMessages((prev) =>
              applyReactionToMessage(prev, data.message_id!, data.user_id!, data.reaction!)
            );
          }
          break;

        case 'message_deleted':
          if (data.conversation_id && data.message_id) {
            const deleteForAll = Boolean(data.delete_for_everyone);
            if (data.conversation_id === activeConvId) {
              updateActiveMessages((prev) =>
                applyDeletedMessage(prev, data.message_id!, deleteForAll)
              );
            }
            setConversations((prev) =>
              syncConversationLastMessageMutation(
                prev,
                data.conversation_id!,
                data.message_id!,
                (lastMsg) => ({
                  ...lastMsg,
                  is_deleted: true,
                  deleted_for_everyone: deleteForAll,
                })
              )
            );
          }
          break;

        case 'message_edited':
          if (data.conversation_id && data.message_id && data.content) {
            const editedContent = data.content;
            if (data.conversation_id === activeConvId) {
              updateActiveMessages((prev) =>
                applyEditedMessage(prev, data.message_id!, editedContent)
              );
            }
            setConversations((prev) =>
              syncConversationLastMessageMutation(
                prev,
                data.conversation_id!,
                data.message_id!,
                (lastMsg) => ({ ...lastMsg, content: editedContent, is_edited: true })
              )
            );
          }
          break;
      }
    },
    [updateActiveMessages, user?.id]
  );

  const { isConnected: isWsConnected, sendPayload: sendWsPayload } = useChatWebSocket({
    enabled: Boolean(user),
    onEvent: handleWsEvent,
  });

  // Fetch messages and mark read whenever active conversation or retry key changes.
  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;

    const loadMessages = async () => {
      try {
        const data = await chatService.getMessages(selectedId);
        if (!cancelled) {
          setMsgsCache({
            requestKey: msgsRequestKey,
            items: data || [],
            error: null,
          });
        }
      } catch (err) {
        if (!cancelled) {
          const message = extractApiErrorMessage(err, 'Could not load conversation history.');
          setMsgsCache({
            requestKey: msgsRequestKey,
            items: [],
            error: message,
          });
        }
      }
    };

    void loadMessages();
    void chatService
      .markAsRead(selectedId)
      .then(() => {
        if (!cancelled) {
          setConversations((prev) =>
            prev.map((conv) => (conv.id === selectedId ? { ...conv, unread_count: 0 } : conv))
          );
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [msgsRequestKey, selectedId]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior,
      });
      setIsScrolledUp(false);
    }
  }, []);

  useEffect(() => {
    if (!isScrolledUp && scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'auto',
      });
    }
  }, [isScrolledUp, messages, typingUser]);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    setIsScrolledUp(scrollHeight - (scrollTop + clientHeight) > 150);
  };

  const resetThreadUiState = useCallback(() => {
    setReplyingTo(null);
    setEditingMessage(null);
    setShowInfoDrawer(false);
    setTypingUser(null);
    setIsScrolledUp(false);
  }, []);

  const handleSelectConversation = useCallback(
    (conv: Conversation) => {
      resetThreadUiState();
      if (searchParams.get('conversation') !== String(conv.id)) {
        setSearchParams({ conversation: String(conv.id) });
      }
    },
    [resetThreadUiState, searchParams, setSearchParams]
  );

  const handleClearSelection = useCallback(() => {
    resetThreadUiState();
    if (searchParams.has('conversation') || searchParams.has('user')) {
      setSearchParams({});
    }
  }, [resetThreadUiState, searchParams, setSearchParams]);

  const handleSendMessage = async (content: string) => {
    if (!selectedId) return;

    if (editingMessage) {
      try {
        const updated = await chatService.editMessage(editingMessage.id, content);
        updateActiveMessages((prev) =>
          prev.map((m) => (m.id === updated.id ? updated : m))
        );
        setConversations((prev) =>
          syncConversationLastMessageMutation(prev, selectedId, updated.id, () => updated)
        );
        sendWsPayload({
          type: 'edit_message',
          conversation_id: selectedId,
          message_id: editingMessage.id,
          content,
        });
        setEditingMessage(null);
      } catch {
        toast.error('Failed to update message.');
      }
      return;
    }

    setSending(true);
    try {
      const sentViaWs = sendWsPayload({
        type: 'chat_message',
        conversation_id: selectedId,
        message: content,
        reply_to: replyingTo?.id,
      });

      if (!sentViaWs) {
        const msg = await chatService.sendMessage(selectedId, content, replyingTo?.id);
        updateActiveMessages((prev) => dedupeAppendMessage(prev, msg));
        setConversations((prev) =>
          updateConversationLastMessage(prev, selectedId, msg, selectedId, false)
        );
      }
      setReplyingTo(null);
    } catch {
      toast.error('Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSendFile = async (
    file: File,
    type: 'image' | 'video' | 'audio' | 'document',
    caption?: string
  ) => {
    if (!selectedId) return;
    setSending(true);
    try {
      const msg = await chatService.sendMedia(
        selectedId,
        file,
        type,
        caption ?? '',
        replyingTo?.id
      );
      updateActiveMessages((prev) => dedupeAppendMessage(prev, msg));
      setConversations((prev) =>
        updateConversationLastMessage(prev, selectedId, msg, selectedId, false)
      );
      setReplyingTo(null);
      toast.success('Media shared.');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Media upload failed.'));
    } finally {
      setSending(false);
    }
  };

  const handleReact = (msgId: number, emoji: string) => {
    if (!selectedId || !user?.id) return;

    const { nextMessages, removed } = toggleUserReactionOnMessage(
      messages,
      msgId,
      user.id,
      emoji
    );
    updateActiveMessages(() => nextMessages);

    if (removed) {
      void chatService.removeReaction(msgId);
      return;
    }

    const sentViaWs = sendWsPayload({
      type: 'message_reaction',
      conversation_id: selectedId,
      message_id: msgId,
      reaction: emoji,
    });
    if (!sentViaWs) {
      void chatService.reactToMessage(msgId, emoji);
    }
  };

  const handleDelete = (msgId: number) => {
    if (!selectedId) return;
    const sentViaWs = sendWsPayload({
      type: 'delete_message',
      conversation_id: selectedId,
      message_id: msgId,
      delete_for_everyone: true,
    });
    if (!sentViaWs) {
      void chatService.deleteMessage(msgId);
    }

    updateActiveMessages((prev) => applyDeletedMessage(prev, msgId, true));
    setConversations((prev) =>
      syncConversationLastMessageMutation(prev, selectedId, msgId, (lastMsg) => ({
        ...lastMsg,
        is_deleted: true,
        deleted_for_everyone: true,
      }))
    );
  };

  const handleStartNewChat = async (targetUser: ChatUser) => {
    setIsNewChatOpen(false);
    try {
      const conv = await chatService.getOrCreateConversation(targetUser.id);
      setConversations((prev) => (prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]));
      handleSelectConversation(conv);
    } catch {
      toast.error('Failed to start conversation.');
    }
  };

  const handleTypingEmission = (isTyping: boolean) => {
    if (!selectedId) return;
    sendWsPayload({
      type: 'typing_status',
      conversation_id: selectedId,
      is_typing: isTyping,
    });
  };

  const filteredConversations = useMemo(
    () => filterConversationsByQuery(conversations, sidebarSearch, user?.id),
    [conversations, sidebarSearch, user?.id]
  );

  const otherParticipant = selected?.participants_details?.find((p) => p.id !== user?.id);
  const participantName = selected?.is_group
    ? selected.group_name
    : otherParticipant?.full_name || otherParticipant?.username || 'Farmket User';
  const participantAvatar = selected?.is_group
    ? selected.group_icon_url
    : otherParticipant?.profile_picture;
  const isParticipantOnline = otherParticipant ? onlineUsers.has(otherParticipant.id) : false;

  const sharedMediaMessages = useMemo(
    () =>
      messages.filter(
        (m) => ['image', 'document', 'video'].includes(m.message_type) && m.file_url
      ),
    [messages]
  );

  return (
    <div className="h-full w-full flex flex-col relative overflow-hidden bg-surface">
      {!isWsConnected && (
        <div
          role="status"
          className="type-caption font-medium shrink-0 bg-warning-container text-warning border-b border-outline-variant py-1.5 px-4 flex items-center justify-center gap-2"
        >
          <AppIcon name="wifi-off" size="sm" />
          <span>Real-time link reconnecting. Messages will sync automatically.</span>
        </div>
      )}

      <div className="w-full flex-1 min-h-0 flex overflow-hidden">
        <div
          className={cn(
            'w-full min-[840px]:w-[256px] min-[1200px]:w-[340px] shrink-0 bg-surface-container transition-colors z-10',
            selected ? 'hidden min-[840px]:block' : 'block'
          )}
        >
          <ChatSidebar
            loading={loadingConv}
            error={convFetchError}
            onRetry={() => setConvRetryCount((c) => c + 1)}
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

        <div
          className={cn(
            'flex-1 flex flex-col min-w-0 min-h-0 bg-background relative',
            !selected ? 'hidden min-[840px]:flex' : 'flex'
          )}
        >
          {selected ? (
            <>
              <ChatThreadHeader
                participantName={participantName}
                participantAvatar={participantAvatar}
                otherParticipant={otherParticipant}
                isParticipantOnline={isParticipantOnline}
                typingUser={typingUser}
                showInfoDrawer={showInfoDrawer}
                onBack={handleClearSelection}
                onToggleInfo={() => setShowInfoDrawer((v) => !v)}
              />

              <ChatMessageList
                scrollRef={scrollRef}
                loading={loadingMsgs}
                error={msgsError}
                messages={messages}
                participantName={participantName}
                currentUserId={user?.id}
                typingUser={typingUser}
                isScrolledUp={isScrolledUp}
                onScroll={handleScroll}
                onScrollToBottom={() => scrollToBottom('smooth')}
                onRetryLoad={() => setMsgsRetryCount((c) => c + 1)}
                onReply={(msg) => {
                  setEditingMessage(null);
                  setReplyingTo(msg);
                }}
                onReact={handleReact}
                onEdit={(msg) => {
                  setReplyingTo(null);
                  setEditingMessage(msg);
                }}
                onDelete={handleDelete}
              />

              <div className="shrink-0 bg-surface p-3 min-[600px]:p-4 border-t border-outline-variant transition-colors">
                <ChatInput
                  key={editingMessage ? `edit-${editingMessage.id}` : 'compose'}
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
            <div className="flex-1 flex items-center justify-center p-8 bg-background">
              <EmptyState
                icon={<AppIcon name="leaf" size="2xl" />}
                iconVariant="brand"
                title="Fresh Harvest Direct Messages"
                description="Connect directly with certified farmers and verified buyers. Coordinate harvest schedules, pre-booking reservations, or produce specs."
                action={{
                  label: 'Start a New Conversation',
                  onClick: () => setIsNewChatOpen(true),
                  icon: <AppIcon name="plus" size="sm" />,
                }}
                size="lg"
                className="border-0 bg-transparent max-w-md"
              />
            </div>
          )}

          <ChatInfoDrawer
            isOpen={Boolean(showInfoDrawer && selected && otherParticipant)}
            participantName={participantName}
            participantAvatar={participantAvatar}
            otherParticipant={otherParticipant}
            isParticipantOnline={isParticipantOnline}
            sharedMediaMessages={sharedMediaMessages}
            onClose={() => setShowInfoDrawer(false)}
            onVisitFarmerProfile={(farmerId) => navigate(`/farmers/${farmerId}`)}
          />
        </div>
      </div>

      <NewChatModal
        isOpen={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        onSelectUser={handleStartNewChat}
      />
    </div>
  );
};

export default Chat;
