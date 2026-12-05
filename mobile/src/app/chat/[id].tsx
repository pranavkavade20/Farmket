import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Pencil,
  Reply,
  Send,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  ChatMessage,
  deleteChatMessage,
  editChatMessage,
  fetchConversationDetail,
  fetchMessages,
  markAsRead,
  reactToMessage,
  sendMessage,
  unreactToMessage,
} from '../../api/chat';
import {
  AppChatBubble,
  AppText,
  Avatar,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useChatWebSocket } from '../../hooks/useChatWebSocket';

const REACTION_EMOJIS = ['👍', '❤️', '🌾', '🍅', '🙏'];

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const convId = Number(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const listRef = useRef<FlatList<ChatMessage>>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<ChatMessage | null>(null);
  const [confirmDeleteMsg, setConfirmDeleteMsg] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerOnlineOverride, setPeerOnlineOverride] = useState<boolean | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  const { data: conversation } = useQuery({
    queryKey: ['conversation', convId],
    queryFn: () => fetchConversationDetail(convId),
    enabled: Number.isFinite(convId) && Boolean(user),
  });

  const {
    data: messages = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['messages', convId],
    queryFn: () => fetchMessages(convId),
    enabled: Number.isFinite(convId) && Boolean(user),
  });

  const peer = useMemo(
    () =>
      conversation?.participants_details?.find((p) => p.id !== user?.id) ||
      conversation?.participants_details?.[0],
    [conversation, user?.id]
  );

  const peerTitle = conversation?.is_group
    ? conversation.group_name || 'Group Chat'
    : peer?.full_name || peer?.username || 'Farmket Chat';

  const isPeerOnline =
    !conversation?.is_group && peer
      ? peerOnlineOverride ?? Boolean(peer.is_online)
      : false;

  useEffect(() => {
    if (!Number.isFinite(convId) || !user) return;
    markAsRead(convId)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
      })
      .catch(() => {});
  }, [convId, user, queryClient]);

  const { sendWsMessage } = useChatWebSocket({
    enabled: Boolean(user && Number.isFinite(convId)),
    onEvent: useCallback(
      (evt) => {
        if (evt.type === 'user_status' && peer && evt.user_id === peer.id) {
          setPeerOnlineOverride(evt.status === 'online');
          return;
        }
        if ('conversation_id' in evt && evt.conversation_id !== convId) return;

        if (evt.type === 'typing_status' && evt.user_id !== user?.id) {
          setPeerTyping(evt.is_typing);
          return;
        }
        if (
          evt.type === 'chat_message' ||
          evt.type === 'message_edited' ||
          evt.type === 'message_deleted' ||
          evt.type === 'message_reaction' ||
          evt.type === 'message_read'
        ) {
          queryClient.invalidateQueries({ queryKey: ['messages', convId] });
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
          if (evt.type === 'chat_message' && evt.message.sender !== user?.id) {
            markAsRead(convId).catch(() => {});
          }
        }
      },
      [convId, peer, queryClient, user?.id]
    ),
  });

  const handleTextChange = (text: string) => {
    setDraft(text);
    setSendError(null);
    sendWsMessage({
      type: 'typing_status',
      conversation_id: convId,
      is_typing: text.trim().length > 0,
    });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      sendWsMessage({
        type: 'typing_status',
        conversation_id: convId,
        is_typing: false,
      });
    }, 2200);
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setSendError(null);
    try {
      if (editingMsg) {
        await editChatMessage(editingMsg.id, trimmed);
        setEditingMsg(null);
      } else {
        await sendMessage(convId, trimmed, replyTo?.id);
        setReplyTo(null);
      }
      setDraft('');
      sendWsMessage({
        type: 'typing_status',
        conversation_id: convId,
        is_typing: false,
      });
      await queryClient.invalidateQueries({ queryKey: ['messages', convId] });
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
    } catch {
      setSendError('Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleReaction = async (emoji: string) => {
    if (!selectedMsg) return;
    const msg = selectedMsg;
    setSelectedMsg(null);
    const existingOwn = msg.reactions?.find(
      (r) => r.user === user?.id && r.reaction === emoji
    );
    try {
      if (existingOwn) {
        await unreactToMessage(msg.id);
      } else {
        await reactToMessage(msg.id, emoji);
      }
      await queryClient.invalidateQueries({ queryKey: ['messages', convId] });
    } catch {
      setSendError('Could not update reaction.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDeleteMsg) return;
    setDeleting(true);
    try {
      await deleteChatMessage(confirmDeleteMsg.id);
      setConfirmDeleteMsg(null);
      await queryClient.invalidateQueries({ queryKey: ['messages', convId] });
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
    } catch {
      setSendError('Could not delete message.');
    } finally {
      setDeleting(false);
    }
  };

  const orderedMessages = useMemo(
    () =>
      [...messages].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      ),
    [messages]
  );

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Conversation Header */}
      <View
        style={[
          styles.chatHeader,
          {
            paddingTop: Math.max(insets.top, 12) + 6,
            backgroundColor: colors.background.surface,
            borderBottomColor: colors.border.subtle,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back to messages"
          style={styles.backBtn}
        >
          <ArrowLeft size={22} color={colors.text.primary} />
        </TouchableOpacity>

        <Avatar
          src={conversation?.is_group ? conversation.group_icon_url : peer?.profile_picture}
          name={peerTitle}
          size={40}
          isOnline={isPeerOnline}
        />

        <View style={styles.flexOne}>
          <AppText variant="body" weight="bold" numberOfLines={1}>
            {peerTitle}
          </AppText>
          <AppText
            variant="caption"
            color={
              peerTyping || isPeerOnline
                ? colors.brand.text
                : colors.text.secondary
            }
            weight={peerTyping ? 'semibold' : 'normal'}
          >
            {peerTyping
              ? 'Typing...'
              : isPeerOnline
              ? 'Online now'
              : peer?.user_type === 'farmer'
              ? 'Verified Farmer'
              : peer?.user_type === 'buyer'
              ? 'Buyer'
              : 'Direct chat'}
          </AppText>
        </View>
      </View>

      {isLoading && messages.length === 0 ? (
        <LoadingState message="Loading messages..." />
      ) : isError ? (
        <ErrorState
          title="Could not load conversation"
          description="Please check your connection and try again."
          onRetry={() => refetch()}
          retrying={isRefetching}
        />
      ) : (
        <FlatList<ChatMessage>
          ref={listRef}
          data={orderedMessages}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => {
            if (orderedMessages.length > 0) {
              listRef.current?.scrollToEnd({ animated: false });
            }
          }}
          renderItem={({ item }) => (
            <AppChatBubble
              message={item}
              isMe={item.sender === user?.id}
              onLongPress={(m) => {
                if (!m.is_deleted) setSelectedMsg(m);
              }}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title="Say hello!"
              description={`Start a direct conversation with ${peerTitle}.`}
            />
          }
        />
      )}

      {/* Reply / Edit Context Strip */}
      {(replyTo || editingMsg || sendError) ? (
        <View
          style={[
            styles.contextStrip,
            {
              backgroundColor: colors.background.surface,
              borderTopColor: colors.border.subtle,
            },
          ]}
        >
          {sendError ? (
            <AppText variant="caption" color={colors.status.danger} weight="semibold">
              {sendError}
            </AppText>
          ) : null}

          {replyTo ? (
            <View
              style={[
                styles.previewBox,
                {
                  backgroundColor: colors.brand.soft,
                  borderLeftColor: colors.brand.primary,
                  borderRadius: radius.md,
                },
              ]}
            >
              <View style={styles.flexOne}>
                <AppText variant="caption" weight="bold" color={colors.brand.text}>
                  Replying to {replyTo.sender_details?.full_name || 'Message'}
                </AppText>
                <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                  {replyTo.content}
                </AppText>
              </View>
              <TouchableOpacity
                onPress={() => setReplyTo(null)}
                accessibilityLabel="Cancel reply"
                style={styles.dismissBtn}
              >
                <X size={16} color={colors.text.primary} />
              </TouchableOpacity>
            </View>
          ) : null}

          {editingMsg ? (
            <View
              style={[
                styles.previewBox,
                {
                  backgroundColor: colors.status.infoMuted,
                  borderLeftColor: colors.status.info,
                  borderRadius: radius.md,
                },
              ]}
            >
              <View style={styles.flexOne}>
                <AppText variant="caption" weight="bold" color={colors.status.infoText}>
                  Editing message
                </AppText>
                <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                  {editingMsg.content}
                </AppText>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setEditingMsg(null);
                  setDraft('');
                }}
                accessibilityLabel="Cancel edit"
                style={styles.dismissBtn}
              >
                <X size={16} color={colors.text.primary} />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Composer */}
      <View
        style={[
          styles.composerBar,
          {
            backgroundColor: colors.background.surface,
            borderTopColor: colors.border.subtle,
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={handleTextChange}
          placeholder={editingMsg ? 'Edit your message...' : 'Write a message...'}
          placeholderTextColor={colors.text.muted}
          multiline
          maxLength={2000}
          style={[
            styles.input,
            {
              backgroundColor: colors.background.container,
              color: colors.text.primary,
              borderColor: colors.border.subtle,
              borderRadius: radius.xl,
            },
          ]}
        />

        <TouchableOpacity
          onPress={handleSend}
          disabled={!draft.trim() || sending}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          style={[
            styles.sendBtn,
            {
              backgroundColor: draft.trim()
                ? colors.brand.primary
                : colors.background.containerHigh,
            },
          ]}
        >
          <Send
            size={18}
            color={draft.trim() ? colors.text.onPrimary : colors.text.muted}
          />
        </TouchableOpacity>
      </View>

      {/* Long-Press Actions Sheet */}
      <BottomSheet
        visible={Boolean(selectedMsg)}
        onClose={() => setSelectedMsg(null)}
        title="Message Actions"
      >
        <View style={styles.sheetActions}>
          <View style={styles.reactionRow}>
            {REACTION_EMOJIS.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                onPress={() => handleReaction(emoji)}
                style={[
                  styles.emojiBtn,
                  {
                    backgroundColor: colors.background.container,
                    borderColor: colors.border.subtle,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <AppText variant="h2">{emoji}</AppText>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            onPress={() => {
              if (selectedMsg) {
                setReplyTo(selectedMsg);
                setEditingMsg(null);
              }
              setSelectedMsg(null);
            }}
            style={[styles.sheetOption, { borderBottomColor: colors.border.subtle }]}
          >
            <Reply size={18} color={colors.text.primary} />
            <AppText variant="body" weight="semibold">
              Reply to message
            </AppText>
          </TouchableOpacity>

          {selectedMsg?.sender === user?.id ? (
            <>
              <TouchableOpacity
                onPress={() => {
                  if (selectedMsg) {
                    setEditingMsg(selectedMsg);
                    setReplyTo(null);
                    setDraft(selectedMsg.content);
                  }
                  setSelectedMsg(null);
                }}
                style={[styles.sheetOption, { borderBottomColor: colors.border.subtle }]}
              >
                <Pencil size={18} color={colors.brand.text} />
                <AppText variant="body" weight="semibold">
                  Edit message
                </AppText>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  const target = selectedMsg;
                  setSelectedMsg(null);
                  setConfirmDeleteMsg(target);
                }}
                style={styles.sheetOption}
              >
                <Trash2 size={18} color={colors.status.danger} />
                <AppText variant="body" weight="semibold" color={colors.status.danger}>
                  Delete message
                </AppText>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmDeleteMsg)}
        title="Delete message?"
        description="This will remove the message content for the conversation."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmDeleteMsg(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
  messagesList: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 8,
  },
  contextStrip: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 4,
    borderTopWidth: 1,
    gap: 6,
  },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderLeftWidth: 3,
    gap: 8,
  },
  dismissBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 112,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    fontSize: 15,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetActions: {
    gap: 8,
    paddingBottom: 16,
  },
  reactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  emojiBtn: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
