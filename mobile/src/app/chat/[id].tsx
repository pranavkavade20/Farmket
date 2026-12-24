import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { isCancel } from 'axios';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  Check,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Paperclip,
  Pencil,
  Reply,
  RotateCcw,
  Send,
  Smile,
  Store,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  CHAT_MEDIA_MAX_BYTES,
  ChatMessage,
  ChatUploadMediaType,
  deleteChatMessage,
  editChatMessage,
  fetchConversationDetail,
  fetchMessages,
  formatAttachmentSize,
  formatChatMessagePreview,
  markAsRead,
  reactToMessage,
  refreshAttachmentLink,
  sendMessage,
  unreactToMessage,
  uploadChatMedia,
} from '../../api/chat';
import {
  AppChatBubble,
  AppHeader,
  AppText,
  Avatar,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  HeaderIconButton,
  LoadingState,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useChatWebSocket } from '../../hooks/useChatWebSocket';
import { useI18n, type SupportedLocale, type TranslateFn } from '../../i18n/I18nContext';
import { formatDate } from '../../utils/format';

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const QUICK_EMOJIS = ['👋', '🌾', '🍅', '✅', '🙏', '👍'];

const ALLOWED_EXTENSIONS_BY_TYPE: Record<ChatUploadMediaType, Set<string>> = {
  image: new Set(['jpg', 'jpeg', 'png', 'webp']),
  video: new Set(['mp4', 'mov', 'webm']),
  document: new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt']),
};

const DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
];

type StagedAttachment = {
  uri: string;
  name: string;
  mimeType: string;
  fileSize?: number | null;
  messageType: ChatUploadMediaType;
  clientMessageId: string;
};

type ViewerImageState = {
  message: ChatMessage;
  url: string;
};

function generateClientMessageId(): string {
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getFileExtension(nameOrUri?: string | null): string {
  if (!nameOrUri) return '';
  const clean = nameOrUri.split('?')[0].split('#')[0];
  const lastDot = clean.lastIndexOf('.');
  if (lastDot === -1) return '';
  return clean.slice(lastDot + 1).toLowerCase();
}

function inferMimeFromExtension(ext: string, fallbackType: ChatUploadMediaType): string {
  const map: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    txt: 'text/plain',
  };
  if (map[ext]) return map[ext];
  if (fallbackType === 'image') return 'image/jpeg';
  if (fallbackType === 'video') return 'video/mp4';
  return 'application/octet-stream';
}

function extractUploadErrorMessage(err: unknown, t: TranslateFn): string {
  const apiErr = err as {
    response?: { data?: { error?: string; detail?: string; file?: string | string[] } };
    message?: string;
  };
  const fileErr = apiErr?.response?.data?.file;
  if (Array.isArray(fileErr) && fileErr[0]) return fileErr[0];
  if (typeof fileErr === 'string' && fileErr) return fileErr;
  return (
    apiErr?.response?.data?.error ||
    apiErr?.response?.data?.detail ||
    t('mediaUpload.uploadFailedRetry')
  );
}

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

function getDateChipLabel(
  iso: string,
  t: TranslateFn,
  locale: SupportedLocale
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return t('chat.today');
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((todayStart - dayStart) / 86400000);
  if (diffDays === 0) return t('chat.today');
  if (diffDays === 1) return t('chat.yesterday');
  return formatDate(iso, locale);
}

export default function ChatRoomScreen() {
  const { t, locale } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const convId = Number(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius, shadows } = useTheme();
  const { user } = useAuth();

  const listRef = useRef<FlatList<ChatTimelineItem>>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  const [draft, setDraft] = useState('');
  const [showQuickEmoji, setShowQuickEmoji] = useState(false);
  const [attachSheetVisible, setAttachSheetVisible] = useState(false);
  const [stagedAttachment, setStagedAttachment] = useState<StagedAttachment | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadFailed, setUploadFailed] = useState(false);
  const [permissionNotice, setPermissionNotice] = useState<{
    message: string;
    canOpenSettings: boolean;
  } | null>(null);
  const [openingAttachmentId, setOpeningAttachmentId] = useState<number | null>(null);
  const [viewerImage, setViewerImage] = useState<ViewerImageState | null>(null);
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
    ? conversation.group_name || t('chat.groupChatFallback')
    : peer?.full_name || peer?.username || t('chat.farmketChatFallback');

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
      if (uploadAbortRef.current) uploadAbortRef.current.abort();
    };
  }, []);

  const stageValidatedAsset = useCallback(
    (
      messageType: ChatUploadMediaType,
      uri: string,
      rawName?: string | null,
      rawMime?: string | null,
      fileSize?: number | null
    ) => {
      setPermissionNotice(null);
      setSendError(null);
      setUploadFailed(false);

      let ext = getFileExtension(rawName) || getFileExtension(uri);
      if (!ext && rawMime) {
        if (rawMime === 'image/png') ext = 'png';
        else if (rawMime === 'image/webp') ext = 'webp';
        else if (rawMime.startsWith('image/')) ext = 'jpg';
        else if (rawMime === 'video/webm') ext = 'webm';
        else if (rawMime === 'video/quicktime') ext = 'mov';
        else if (rawMime.startsWith('video/')) ext = 'mp4';
        else if (rawMime === 'application/pdf') ext = 'pdf';
      }

      if (!ALLOWED_EXTENSIONS_BY_TYPE[messageType].has(ext)) {
        const allowedLabel = Array.from(ALLOWED_EXTENSIONS_BY_TYPE[messageType])
          .map((e) => e.toUpperCase())
          .join(', ');
        setSendError(
          t('mediaUpload.unsupportedFormat', {
            type: messageType,
            allowed: allowedLabel,
          })
        );
        return;
      }

      const maxBytes = CHAT_MEDIA_MAX_BYTES[messageType];
      if (fileSize && fileSize > maxBytes) {
        setSendError(
          t('mediaUpload.fileSizeLimit', {
            type: messageType.charAt(0).toUpperCase() + messageType.slice(1),
            limit: formatAttachmentSize(maxBytes),
          })
        );
        return;
      }

      const fallbackName = `${messageType}-${Date.now()}.${ext}`;
      const safeName = (rawName || fallbackName).trim() || fallbackName;
      const mimeType =
        rawMime && rawMime !== 'application/octet-stream'
          ? rawMime
          : inferMimeFromExtension(ext, messageType);

      setEditingMsg(null);
      setStagedAttachment({
        uri,
        name: safeName,
        mimeType,
        fileSize: fileSize ?? null,
        messageType,
        clientMessageId: generateClientMessageId(),
      });
    },
    [t]
  );

  const handlePickCamera = async () => {
    setAttachSheetVisible(false);
    setPermissionNotice(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setPermissionNotice({
        message: t('mediaUpload.cameraPermission'),
        canOpenSettings: perm.canAskAgain === false,
      });
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    stageValidatedAsset('image', asset.uri, asset.fileName, asset.mimeType, asset.fileSize);
  };

  const handlePickLibrary = async () => {
    setAttachSheetVisible(false);
    setPermissionNotice(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setPermissionNotice({
        message: t('mediaUpload.libraryPermission'),
        canOpenSettings: perm.canAskAgain === false,
      });
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    const detectedType: ChatUploadMediaType =
      asset.type === 'video' || asset.mimeType?.startsWith('video/') ? 'video' : 'image';
    stageValidatedAsset(
      detectedType,
      asset.uri,
      asset.fileName,
      asset.mimeType,
      asset.fileSize
    );
  };

  const handlePickDocument = async () => {
    setAttachSheetVisible(false);
    setPermissionNotice(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: DOCUMENT_MIME_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      stageValidatedAsset('document', asset.uri, asset.name, asset.mimeType, asset.size);
    } catch {
      setSendError(t('mediaUpload.docPermissionError'));
    }
  };

  const handleCancelUpload = () => {
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
      uploadAbortRef.current = null;
    }
    setUploadProgress(null);
    setSending(false);
    setUploadFailed(false);
    setSendError(t('mediaUpload.uploadCancelled'));
  };

  const handleClearStagedAttachment = () => {
    if (sending) return;
    setStagedAttachment(null);
    setUploadProgress(null);
    setUploadFailed(false);
    setSendError(null);
  };

  const handleRefreshAttachmentUrl = useCallback(
    async (msg: ChatMessage): Promise<string | null> => {
      try {
        const res = await refreshAttachmentLink(msg.id);
        if (res.file_url) {
          queryClient.setQueryData<ChatMessage[]>(['messages', convId], (prev) =>
            prev
              ? prev.map((m) => (m.id === msg.id ? { ...m, file_url: res.file_url } : m))
              : prev
          );
          return res.file_url;
        }
      } catch {
        // Return null so UI shows fallback card
      }
      return null;
    },
    [convId, queryClient]
  );

  const handleOpenAttachment = useCallback(
    async (msg: ChatMessage) => {
      setOpeningAttachmentId(msg.id);
      setSendError(null);
      try {
        let targetUrl = msg.file_url || null;
        try {
          const fresh = await refreshAttachmentLink(msg.id);
          if (fresh.file_url) {
            targetUrl = fresh.file_url;
            queryClient.setQueryData<ChatMessage[]>(['messages', convId], (prev) =>
              prev
                ? prev.map((m) => (m.id === msg.id ? { ...m, file_url: fresh.file_url } : m))
                : prev
            );
          }
        } catch {
          // Use existing URL if refresh failed transiently
        }

        if (!targetUrl) {
          setSendError(t('messages.attachmentUnavailable'));
          return;
        }

        try {
          await WebBrowser.openBrowserAsync(targetUrl);
        } catch {
          await Linking.openURL(targetUrl);
        }
      } catch {
        setSendError(t('messages.couldNotOpenAttachment'));
      } finally {
        setOpeningAttachmentId((prev) => (prev === msg.id ? null : prev));
      }
    },
    [convId, queryClient, t]
  );

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (sending) return;

    if (stagedAttachment && !editingMsg) {
      const controller = new AbortController();
      uploadAbortRef.current = controller;
      setSending(true);
      setSendError(null);
      setUploadFailed(false);
      setUploadProgress(0);
      setShowQuickEmoji(false);

      try {
        const created = await uploadChatMedia({
          conversationId: convId,
          file: {
            uri: stagedAttachment.uri,
            name: stagedAttachment.name,
            type: stagedAttachment.mimeType,
          },
          messageType: stagedAttachment.messageType,
          content: trimmed,
          replyTo: replyTo?.id,
          clientMessageId: stagedAttachment.clientMessageId,
          onProgress: (pct) => setUploadProgress(pct),
          signal: controller.signal,
        });

        setStagedAttachment(null);
        setDraft('');
        setReplyTo(null);
        setUploadFailed(false);
        queryClient.setQueryData<ChatMessage[]>(['messages', convId], (prev) => {
          if (!prev) return [created];
          if (prev.some((m) => m.id === created.id)) {
            return prev.map((m) => (m.id === created.id ? created : m));
          }
          return [...prev, created];
        });
        await queryClient.invalidateQueries({ queryKey: ['messages', convId] });
        await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      } catch (err) {
        if (!isCancel(err)) {
          setUploadFailed(true);
          setSendError(extractUploadErrorMessage(err, t));
        }
      } finally {
        uploadAbortRef.current = null;
        setUploadProgress(null);
        setSending(false);
      }
      return;
    }

    if (!trimmed) return;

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
      setSendError(t('messages.sendErrorRetry'));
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
      setSendError(t('messages.reactError'));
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
      setSendError(t('messages.deleteError'));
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
          label: getDateChipLabel(m.created_at, t, locale),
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
  }, [messages, t, locale]);

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background.main }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader
        title={peerTitle}
        subtitle={
          peerTyping
            ? t('chat.typingLower')
            : isPeerOnline
            ? t('chat.onlineLower')
            : isPeerFarmer
            ? t('chat.verifiedFarmerTapStorefront')
            : peer?.user_type === 'buyer'
            ? t('chat.farmketBuyer')
            : t('chat.directConversation')
        }
        subtitleTone={peerTyping || isPeerOnline ? 'brand' : 'default'}
        showBack
        avatar={
          <Avatar
            src={
              conversation?.is_group
                ? conversation.group_icon_url
                : peer?.profile_picture
            }
            name={peerTitle}
            size={36}
            isOnline={isPeerOnline}
          />
        }
        onTitlePress={
          isPeerFarmer && peer?.id
            ? () => router.push(`/farmer/${peer.id}`)
            : undefined
        }
        titlePressAccessibilityLabel={t('chat.visitStorefrontAria')}
        rightActions={
          isPeerFarmer && peer?.id ? (
            <HeaderIconButton
              icon={<Store size={20} color={colors.brand.text} strokeWidth={2} />}
              onPress={() => router.push(`/farmer/${peer.id}`)}
              accessibilityLabel={t('chat.visitStorefrontAria')}
              tinted
            />
          ) : undefined
        }
      />

      {/* Message Canvas */}
      {isLoading && messages.length === 0 ? (
        <LoadingState message={t('messages.loadingMessages')} />
      ) : isError ? (
        <ErrorState
          title={t('messages.loadConvErrorTitle')}
          description={t('chat.mobileLoadErrorDesc')}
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
                  if (!m.is_deleted && !m.deleted_for_everyone) setSelectedMsg(m);
                }}
                onOpenImage={(m, resolvedUrl) =>
                  setViewerImage({ message: m, url: resolvedUrl })
                }
                onOpenAttachment={handleOpenAttachment}
                onRefreshAttachmentUrl={handleRefreshAttachmentUrl}
                openingAttachmentId={openingAttachmentId}
              />
            );
          }}
          ListEmptyComponent={
            <EmptyState
              title={t('chat.sayHelloTitle')}
              description={t('chat.sayHelloDesc', { name: peerTitle })}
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
        {permissionNotice ? (
          <View
            style={[
              styles.errorPill,
              styles.noticeActionRow,
              {
                backgroundColor: colors.status.warningMuted,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppText
              variant="caption"
              color={colors.status.warningText}
              weight="semibold"
              style={styles.flexOne}
            >
              {permissionNotice.message}
            </AppText>
            {permissionNotice.canOpenSettings ? (
              <TouchableOpacity
                onPress={() => void Linking.openSettings()}
                accessibilityRole="button"
                accessibilityLabel={t('chat.openSettingsAria')}
                style={[
                  styles.inlineActionChip,
                  { backgroundColor: colors.background.surface, borderRadius: radius.sm },
                ]}
              >
                <AppText variant="label" weight="bold" color={colors.brand.text}>
                  {t('chat.openSettingsBtn')}
                </AppText>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => setPermissionNotice(null)}
              accessibilityLabel={t('chat.dismissNoticeAria')}
              style={styles.dismissBtn}
            >
              <X size={14} color={colors.status.warningText} />
            </TouchableOpacity>
          </View>
        ) : null}

        {sendError ? (
          <View
            style={[
              styles.errorPill,
              styles.noticeActionRow,
              {
                backgroundColor: colors.status.dangerMuted,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppText
              variant="caption"
              color={colors.status.dangerText}
              weight="semibold"
              style={styles.flexOne}
            >
              {sendError}
            </AppText>
            {uploadFailed && stagedAttachment && !sending ? (
              <TouchableOpacity
                onPress={() => void handleSend()}
                accessibilityRole="button"
                accessibilityLabel={t('mediaUpload.retryUploadAria')}
                style={[
                  styles.inlineActionChip,
                  { backgroundColor: colors.background.surface, borderRadius: radius.sm },
                ]}
              >
                <RotateCcw size={13} color={colors.brand.text} />
                <AppText variant="label" weight="bold" color={colors.brand.text}>
                  {t('common.retry')}
                </AppText>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => {
                setSendError(null);
                setUploadFailed(false);
              }}
              accessibilityLabel={t('chat.dismissErrorAria')}
              style={styles.dismissBtn}
            >
              <X size={14} color={colors.status.dangerText} />
            </TouchableOpacity>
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
                borderRadius: replyTo || editingMsg || stagedAttachment ? radius.xl : 24,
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
                    {replyTo.sender_details?.full_name || t('messages.messageFallback')}
                  </AppText>
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    {formatChatMessagePreview(replyTo, t)}
                  </AppText>
                </View>
                <TouchableOpacity
                  onPress={() => setReplyTo(null)}
                  accessibilityLabel={t('messages.cancelReplyAria')}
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
                    {t('messages.editingMessage')}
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
                  accessibilityLabel={t('messages.cancelEditAria')}
                  style={styles.dismissBtn}
                >
                  <X size={15} color={colors.text.muted} />
                </TouchableOpacity>
              </View>
            ) : null}

            {stagedAttachment ? (
              <View
                style={[
                  styles.stagedPreviewCard,
                  {
                    backgroundColor: colors.background.container,
                    borderColor: colors.border.subtle,
                    borderRadius: radius.md,
                  },
                ]}
              >
                {stagedAttachment.messageType === 'image' ? (
                  <Image
                    source={{ uri: stagedAttachment.uri }}
                    style={[styles.stagedThumb, { borderRadius: radius.sm }]}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.stagedThumb,
                      styles.stagedIconBox,
                      {
                        backgroundColor: colors.semantic.primaryContainer,
                        borderRadius: radius.sm,
                      },
                    ]}
                  >
                    {stagedAttachment.messageType === 'video' ? (
                      <Film size={20} color={colors.semantic.onPrimaryContainer} />
                    ) : (
                      <FileText size={20} color={colors.semantic.onPrimaryContainer} />
                    )}
                  </View>
                )}

                <View style={styles.flexOne}>
                  <AppText variant="label" weight="semibold" numberOfLines={1}>
                    {stagedAttachment.name}
                  </AppText>
                  <AppText variant="caption" color={colors.text.secondary} tabularNums numberOfLines={1}>
                    {uploadProgress !== null
                      ? t('mediaUpload.uploadingPct', { pct: uploadProgress })
                      : t('mediaUpload.readyToSendMeta', {
                          meta: `${stagedAttachment.messageType.toUpperCase()}${
                            stagedAttachment.fileSize
                              ? ` · ${formatAttachmentSize(stagedAttachment.fileSize)}`
                              : ''
                          }`,
                        })}
                  </AppText>
                  {uploadProgress !== null ? (
                    <View
                      style={[
                        styles.progressTrack,
                        { backgroundColor: colors.border.subtle, borderRadius: radius.full },
                      ]}
                    >
                      <View
                        style={[
                          styles.progressFill,
                          {
                            backgroundColor: colors.brand.primary,
                            width: `${Math.max(6, uploadProgress)}%`,
                            borderRadius: radius.full,
                          },
                        ]}
                      />
                    </View>
                  ) : null}
                </View>

                {uploadProgress !== null ? (
                  <TouchableOpacity
                    onPress={handleCancelUpload}
                    accessibilityRole="button"
                    accessibilityLabel={t('mediaUpload.cancelUploadAria')}
                    style={[
                      styles.inlineActionChip,
                      { backgroundColor: colors.status.dangerMuted, borderRadius: radius.sm },
                    ]}
                  >
                    <AppText variant="label" weight="bold" color={colors.status.dangerText}>
                      {t('common.cancel')}
                    </AppText>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={handleClearStagedAttachment}
                    accessibilityRole="button"
                    accessibilityLabel={t('mediaUpload.removeFileAria')}
                    style={styles.dismissBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <X size={16} color={colors.text.muted} />
                  </TouchableOpacity>
                )}
              </View>
            ) : null}

            <View style={styles.inputInnerRow}>
              <TouchableOpacity
                onPress={() => setShowQuickEmoji((prev) => !prev)}
                accessibilityLabel={t('chat.insertQuickEmojiAria')}
                style={styles.emojiToggleBtn}
              >
                <Smile
                  size={21}
                  color={showQuickEmoji ? colors.brand.primary : colors.text.muted}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setShowQuickEmoji(false);
                  setAttachSheetVisible(true);
                }}
                disabled={Boolean(editingMsg) || sending}
                accessibilityRole="button"
                accessibilityLabel={t('mediaUpload.attachMediaAria')}
                style={[styles.emojiToggleBtn, Boolean(editingMsg) && styles.disabledControl]}
              >
                <Paperclip
                  size={20}
                  color={stagedAttachment ? colors.brand.primary : colors.text.muted}
                />
              </TouchableOpacity>

              <TextInput
                value={draft}
                onChangeText={handleTextChange}
                placeholder={
                  editingMsg
                    ? t('messages.editPlaceholder')
                    : stagedAttachment
                    ? t('messages.captionMobilePlaceholder')
                    : t('messages.messageFallback')
                }
                placeholderTextColor={colors.text.muted}
                multiline
                maxLength={2000}
                style={[styles.input, { color: colors.text.primary }]}
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={() => void handleSend()}
            disabled={(!draft.trim() && !stagedAttachment) || sending}
            accessibilityRole="button"
            accessibilityLabel={editingMsg ? t('messages.saveEditAria') : t('messages.sendAria')}
            style={[
              styles.sendCircleBtn,
              shadows.xs,
              {
                backgroundColor:
                  (draft.trim() || stagedAttachment) && !sending
                    ? colors.brand.primary
                    : colors.background.containerHigh,
              },
            ]}
          >
            {editingMsg ? (
              <Check
                size={21}
                color={
                  (draft.trim() || stagedAttachment) && !sending
                    ? colors.text.onPrimary
                    : colors.text.muted
                }
                strokeWidth={2.5}
              />
            ) : (
              <Send
                size={19}
                color={
                  (draft.trim() || stagedAttachment) && !sending
                    ? colors.text.onPrimary
                    : colors.text.muted
                }
              />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Attachment Picker Sheet (Buyer & Farmer) */}
      <BottomSheet
        visible={attachSheetVisible}
        onClose={() => setAttachSheetVisible(false)}
        title={t('mediaUpload.shareAttachmentTitle')}
      >
        <View style={styles.sheetActions}>
          <TouchableOpacity
            onPress={() => void handlePickCamera()}
            style={[styles.sheetOption, { borderBottomColor: colors.border.subtle }]}
            accessibilityRole="button"
            accessibilityLabel={t('mediaUpload.takePhoto')}
          >
            <View
              style={[
                styles.sheetIconCircle,
                { backgroundColor: colors.semantic.primaryContainer, borderRadius: radius.full },
              ]}
            >
              <Camera size={19} color={colors.semantic.onPrimaryContainer} />
            </View>
            <View style={styles.flexOne}>
              <AppText variant="body" weight="semibold">
                {t('mediaUpload.takePhoto')}
              </AppText>
              <AppText variant="caption" color={colors.text.muted}>
                {t('mediaUpload.takePhotoHint')}
              </AppText>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => void handlePickLibrary()}
            style={[styles.sheetOption, { borderBottomColor: colors.border.subtle }]}
            accessibilityRole="button"
            accessibilityLabel={t('mediaUpload.libraryAria')}
          >
            <View
              style={[
                styles.sheetIconCircle,
                { backgroundColor: colors.semantic.primaryContainer, borderRadius: radius.full },
              ]}
            >
              <ImageIcon size={19} color={colors.semantic.onPrimaryContainer} />
            </View>
            <View style={styles.flexOne}>
              <AppText variant="body" weight="semibold">
                {t('mediaUpload.libraryTitle')}
              </AppText>
              <AppText variant="caption" color={colors.text.muted}>
                {t('mediaUpload.libraryHint')}
              </AppText>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => void handlePickDocument()}
            style={styles.sheetOption}
            accessibilityRole="button"
            accessibilityLabel={t('mediaUpload.chooseDocAria')}
          >
            <View
              style={[
                styles.sheetIconCircle,
                { backgroundColor: colors.semantic.primaryContainer, borderRadius: radius.full },
              ]}
            >
              <FileText size={19} color={colors.semantic.onPrimaryContainer} />
            </View>
            <View style={styles.flexOne}>
              <AppText variant="body" weight="semibold">
                {t('mediaUpload.chooseDoc')}
              </AppText>
              <AppText variant="caption" color={colors.text.muted}>
                {t('mediaUpload.chooseDocHint')}
              </AppText>
            </View>
          </TouchableOpacity>
        </View>
      </BottomSheet>

      {/* In-App Full-Screen Image Viewer */}
      <Modal
        visible={Boolean(viewerImage)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerImage(null)}
      >
        <View style={[styles.viewerBackdrop, { backgroundColor: colors.background.dark }]}>
          <View
            style={[
              styles.viewerHeader,
              { paddingTop: Math.max(insets.top, 12) },
            ]}
          >
            <TouchableOpacity
              onPress={() => setViewerImage(null)}
              accessibilityRole="button"
              accessibilityLabel={t('mediaUpload.viewerCloseAria')}
              style={styles.viewerIconBtn}
            >
              <X size={24} color={colors.text.inverse} />
            </TouchableOpacity>
            <AppText
              variant="label"
              weight="semibold"
              color={colors.text.inverse}
              numberOfLines={1}
              style={styles.flexOne}
            >
              {viewerImage?.message.file_name || t('mediaUpload.sharedImageFallback')}
            </AppText>
            {viewerImage ? (
              <TouchableOpacity
                onPress={() => {
                  const target = viewerImage.message;
                  setViewerImage(null);
                  void handleOpenAttachment(target);
                }}
                accessibilityRole="button"
                accessibilityLabel={t('mediaUpload.viewerOpenBrowserAria')}
                style={styles.viewerIconBtn}
              >
                <ExternalLink size={21} color={colors.text.inverse} />
              </TouchableOpacity>
            ) : null}
          </View>

          {viewerImage ? (
            <Image
              source={{ uri: viewerImage.url }}
              style={styles.viewerImage}
              contentFit="contain"
              transition={150}
            />
          ) : null}

          {viewerImage?.message.content ? (
            <View
              style={[
                styles.viewerCaptionBar,
                { paddingBottom: Math.max(insets.bottom, 16) },
              ]}
            >
              <AppText variant="body" color={colors.text.inverse}>
                {viewerImage.message.content}
              </AppText>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Long-Press Actions Sheet */}
      <BottomSheet
        visible={Boolean(selectedMsg)}
        onClose={() => setSelectedMsg(null)}
        title={t('messages.actionsTitle')}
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
              {t('messages.reply')}
            </AppText>
          </TouchableOpacity>

          {selectedMsg?.sender === user?.id ? (
            <>
              {selectedMsg?.message_type === 'text' ? (
                <TouchableOpacity
                  onPress={() => {
                    if (selectedMsg) {
                      setEditingMsg(selectedMsg);
                      setReplyTo(null);
                      setStagedAttachment(null);
                      setUploadFailed(false);
                      setDraft(selectedMsg.content);
                    }
                    setSelectedMsg(null);
                  }}
                  style={[styles.sheetOption, { borderBottomColor: colors.border.subtle }]}
                >
                  <Pencil size={18} color={colors.brand.text} />
                  <AppText variant="body" weight="semibold">
                    {t('messages.editMessage')}
                  </AppText>
                </TouchableOpacity>
              ) : null}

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
                  {t('messages.deleteMessage')}
                </AppText>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmDeleteMsg)}
        title={t('messages.deleteConfirmTitle')}
        description={t('messages.deleteConfirmDesc')}
        confirmLabel={t('common.delete')}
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
  noticeActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 32,
  },
  stagedPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    marginHorizontal: 4,
    marginTop: 4,
    borderWidth: 1,
  },
  stagedThumb: {
    width: 44,
    height: 44,
  },
  stagedIconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 4,
    width: '100%',
    marginTop: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  disabledControl: {
    opacity: 0.4,
  },
  sheetIconCircle: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerBackdrop: {
    flex: 1,
    justifyContent: 'space-between',
  },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  viewerIconBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    flex: 1,
    width: '100%',
  },
  viewerCaptionBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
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
