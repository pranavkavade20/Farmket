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
  Check,
  Pencil,
  Reply,
  Send,
  Smile,
  Store,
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
import { useSafeTopInset } from '../../hooks/useSafeTopInset';
import { formatDate } from '../../utils/format';

const REACTION_EMOJIS = ['👍', '❤️', '😂', '🌾', '🍅', '🙏'];
const QUICK_EMOJIS = ['👋', '🌾', '🍅', '✅', '🙏', '👍'];

type ChatTimelineItem =
  | { kind: 'date'; id: string; label: string }
  | {
      kind: 'message';
      id: string;
      message: ChatMessage;
      isFirstInGroup: boolean;
      isLastInGroup: boolean;
    };

function getDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function getDateChipLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Today';
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((todayStart - dayStart) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return formatDate(iso);
}

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const convId = Number(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const safeTopInset = useSafeTopInset();
  const queryClient = useQueryClient();
  const { colors, radius, shadows } = useTheme();
  const { user } = useAuth();

  const listRef = useRef<FlatList<ChatTimelineItem>>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [draft, setDraft] = useState('');
  const [showQuickEmoji, setShowQuickEmoji] = useState(false);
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

  const isPeerFarmer = !conversation?.is_group && peer?.user_type === 'farmer';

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
    setShowQuickEmoji(false);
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

  const timelineItems = useMemo<ChatTimelineItem[]>(() => {
    const sorted = [...messages].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const items: ChatTimelineItem[] = [];
    let lastDay = '';
    for (let i = 0; i < sorted.length; i += 1) {
      const m = sorted[i];
      const day = getDayKey(m.created_at);
      if (day !== lastDay) {
        lastDay = day;
        items.push({
          kind: 'date',
          id: `date-${day}-${m.id}`,
          label: getDateChipLabel(m.created_at),
        });
      }
      const prev = i > 0 ? sorted[i - 1] : null;
      const next = i < sorted.length - 1 ? sorted[i + 1] : null;
      const samePrev =
        Boolean(prev) &&
        prev!.sender === m.sender &&
        getDayKey(prev!.created_at) === day;
      const sameNext =
        Boolean(next) &&
        next!.sender === m.sender &&
        getDayKey(next!.created_at) === day;

      items.push({
        kind: 'message',
        id: `msg-${m.id}`,
        message: m,
        isFirstInGroup: !samePrev,
        isLastInGroup: !sameNext,
      });
    }
    return items;
  }, [messages]);

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Latest WhatsApp-Style Top App Bar */}
      <View
        style={[
          styles.chatHeader,
          {
            paddingTop: safeTopInset + 4,
            backgroundColor: colors.background.surface,
            borderBottomColor: colors.border.subtle,
          },
        ]}
      >
        <View style={styles.headerLeftCluster}>
          <TouchableOpacity
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back to chats"
            style={styles.backBtn}
          >
            <ArrowLeft size={22} color={colors.text.primary} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={isPeerFarmer ? 0.75 : 1}
            disabled={!isPeerFarmer}
            onPress={() => {
              if (peer?.id && isPeerFarmer) {
                router.push(`/farmer/${peer.id}`);
              }
            }}
            style={styles.peerIdentityTap}
          >
            <Avatar
              src={
                conversation?.is_group
                  ? conversation.group_icon_url
                  : peer?.profile_picture
              }
              name={peerTitle}
              size={38}
              isOnline={isPeerOnline}
            />

            <View style={styles.peerTitleCol}>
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
                numberOfLines={1}
              >
                {peerTyping
                  ? 'typing...'
                  : isPeerOnline
                  ? 'online'
                  : isPeerFarmer
                  ? 'Verified Farmer • tap for storefront'
                  : peer?.user_type === 'buyer'
                  ? 'Farmket Buyer'
                  : 'Direct conversation'}
              </AppText>
            </View>
          </TouchableOpacity>
        </View>

        {isPeerFarmer && peer?.id ? (
          <TouchableOpacity
            onPress={() => router.push(`/farmer/${peer.id}`)}
            accessibilityRole="button"
            accessibilityLabel="Visit farmer storefront"
            style={[
              styles.storeBtn,
              { backgroundColor: colors.background.container, borderRadius: radius.full },
            ]}
          >
            <Store size={18} color={colors.brand.text} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Message Canvas */}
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
        <FlatList<ChatTimelineItem>
          ref={listRef}
          data={timelineItems}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => {
            if (timelineItems.length > 0) {
              listRef.current?.scrollToEnd({ animated: false });
            }
          }}
          renderItem={({ item }) => {
            if (item.kind === 'date') {
              return (
                <View style={styles.dateSeparatorWrap}>
                  <View
                    style={[
                      styles.dateChip,
                      shadows.xs,
                      {
                        backgroundColor: colors.background.surface,
                        borderColor: colors.border.subtle,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <AppText variant="label" weight="semibold" color={colors.text.secondary}>
                      {item.label}
                    </AppText>
                  </View>
                </View>
              );
            }

            return (
              <AppChatBubble
                message={item.message}
                isMe={item.message.sender === user?.id}
                isFirstInGroup={item.isFirstInGroup}
                isLastInGroup={item.isLastInGroup}
                onLongPress={(m) => {
                  if (!m.is_deleted) setSelectedMsg(m);
                }}
              />
            );
          }}
          ListEmptyComponent={
            <EmptyState
              title="Say hello!"
              description={`Start your direct conversation with ${peerTitle}.`}
            />
          }
        />
      )}

      {/* Quick Emoji Strip */}
      {showQuickEmoji ? (
        <View
          style={[
            styles.quickEmojiBar,
            {
              backgroundColor: colors.background.surface,
              borderTopColor: colors.border.subtle,
            },
          ]}
        >
          {QUICK_EMOJIS.map((em) => (
            <TouchableOpacity
              key={em}
              onPress={() => setDraft((prev) => `${prev}${em}`)}
              style={styles.quickEmojiBtn}
            >
              <AppText variant="h2">{em}</AppText>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {/* Latest WhatsApp Floating Pill Composer + Circular Green Send CTA */}
      <View
        style={[
          styles.composerArea,
          { paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        {sendError ? (
          <View
            style={[
              styles.errorPill,
              {
                backgroundColor: colors.status.dangerMuted,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppText variant="caption" color={colors.status.dangerText} weight="semibold">
              {sendError}
            </AppText>
          </View>
        ) : null}

        <View style={styles.composerRow}>
          <View
            style={[
              styles.inputPillCard,
              shadows.xs,
              {
                backgroundColor: colors.background.surface,
                borderColor: colors.border.subtle,
                borderRadius: replyTo || editingMsg ? radius.xl : 24,
              },
            ]}
          >
            {replyTo ? (
              <View
                style={[
                  styles.quotedPreview,
                  {
                    backgroundColor: colors.background.container,
                    borderLeftColor: colors.brand.primary,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <View style={styles.flexOne}>
                  <AppText variant="label" weight="bold" color={colors.brand.text}>
                    {replyTo.sender_details?.full_name || 'Message'}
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
                  <X size={15} color={colors.text.muted} />
                </TouchableOpacity>
              </View>
            ) : null}

            {editingMsg ? (
              <View
                style={[
                  styles.quotedPreview,
                  {
                    backgroundColor: colors.status.infoMuted,
                    borderLeftColor: colors.status.info,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <View style={styles.flexOne}>
                  <AppText variant="label" weight="bold" color={colors.status.infoText}>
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
                  <X size={15} color={colors.text.muted} />
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={styles.inputInnerRow}>
              <TouchableOpacity
                onPress={() => setShowQuickEmoji((prev) => !prev)}
                accessibilityLabel="Insert quick reaction emoji"
                style={styles.emojiToggleBtn}
              >
                <Smile
                  size={21}
                  color={showQuickEmoji ? colors.brand.primary : colors.text.muted}
                />
              </TouchableOpacity>

              <TextInput
                value={draft}
                onChangeText={handleTextChange}
                placeholder={editingMsg ? 'Edit message' : 'Message'}
                placeholderTextColor={colors.text.muted}
                multiline
                maxLength={2000}
                style={[styles.input, { color: colors.text.primary }]}
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={handleSend}
            disabled={!draft.trim() || sending}
            accessibilityRole="button"
            accessibilityLabel={editingMsg ? 'Save message edit' : 'Send message'}
            style={[
              styles.sendCircleBtn,
              shadows.xs,
              {
                backgroundColor: draft.trim()
                  ? colors.brand.primary
                  : colors.background.containerHigh,
              },
            ]}
          >
            {editingMsg ? (
              <Check
                size={21}
                color={draft.trim() ? colors.text.onPrimary : colors.text.muted}
                strokeWidth={2.5}
              />
            ) : (
              <Send
                size={19}
                color={draft.trim() ? colors.text.onPrimary : colors.text.muted}
              />
            )}
          </TouchableOpacity>
        </View>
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
              Reply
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
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  headerLeftCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 2,
  },
  backBtn: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  peerIdentityTap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
    minHeight: 44,
  },
  peerTitleCol: {
    flex: 1,
    gap: 1,
  },
  storeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  messagesList: {
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  dateSeparatorWrap: {
    alignItems: 'center',
    marginVertical: 10,
  },
  dateChip: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
  },
  quickEmojiBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderTopWidth: 1,
  },
  quickEmojiBtn: {
    width: 44,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerArea: {
    paddingHorizontal: 8,
    paddingTop: 6,
    gap: 6,
  },
  errorPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  inputPillCard: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  quotedPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderLeftWidth: 3.5,
    marginHorizontal: 4,
    marginTop: 4,
    marginBottom: 4,
    gap: 8,
  },
  dismissBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputInnerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  emojiToggleBtn: {
    width: 38,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 112,
    paddingHorizontal: 6,
    paddingVertical: 9,
    fontSize: 15,
  },
  sendCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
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
    width: 46,
    height: 46,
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
