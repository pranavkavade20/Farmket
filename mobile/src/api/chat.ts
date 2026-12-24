import { apiClient } from './client';
import { resolveMediaUrl } from './config';

export interface ChatUser {
  id: number;
  username: string;
  full_name: string;
  profile_picture: string | null;
  user_type?: string;
  is_online?: boolean;
}

export interface MessageReaction {
  id: number;
  message: number;
  user: number;
  reaction: string;
  created_at: string;
}

export interface ReplyPreview {
  id: number;
  content: string;
  sender_name: string;
  message_type: string;
  file_name?: string | null;
}

export interface ChatMessage {
  id: number;
  conversation: number;
  sender: number;
  sender_details: ChatUser;
  message_type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'location' | 'product';
  content: string;
  file_url?: string | null;
  file_name?: string | null;
  file_size?: number | null;
  client_message_id?: string | null;
  latitude?: number;
  longitude?: number;
  location_name?: string;
  reply_to?: number | null;
  reply_to_details?: ReplyPreview | null;
  reactions?: MessageReaction[];
  is_read: boolean;
  is_edited: boolean;
  is_deleted: boolean;
  deleted_for_everyone: boolean;
  created_at: string;
  updated_at: string;
}

export type ChatUploadMediaType = 'image' | 'video' | 'document';

export const CHAT_MEDIA_MAX_BYTES: Record<'image' | 'video' | 'audio' | 'document', number> = {
  image: 10 * 1024 * 1024,
  video: 25 * 1024 * 1024,
  audio: 15 * 1024 * 1024,
  document: 15 * 1024 * 1024,
};

export function formatAttachmentSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatChatMessagePreview(
  msg?: {
    content?: string | null;
    message_type?: string | null;
    file_name?: string | null;
    location_name?: string | null;
    is_deleted?: boolean;
    deleted_for_everyone?: boolean;
  } | null,
  t?: (key: string, varsOrFallback?: Record<string, string | number> | string, fallback?: string) => string
): string {
  if (!msg) return t ? t('messages.tapToStart', 'Tap to start chatting') : 'Tap to start chatting';
  if (msg.is_deleted || msg.deleted_for_everyone) {
    return t ? t('messages.deletedTombstone', 'This message was deleted') : 'This message was deleted';
  }
  const caption = (msg.content || '').trim();
  switch (msg.message_type) {
    case 'image':
      return caption
        ? t
          ? t('messages.photoPreview', { content: caption })
          : `Photo: ${caption}`
        : t
        ? t('messages.photo', 'Photo')
        : 'Photo';
    case 'video':
      return caption
        ? t
          ? t('messages.videoPreview', { content: caption })
          : `Video: ${caption}`
        : t
        ? t('messages.video', 'Video')
        : 'Video';
    case 'audio':
      return caption
        ? t
          ? t('messages.audioPreview', { content: caption })
          : `Audio: ${caption}`
        : t
        ? t('messages.voiceNote', 'Voice note')
        : 'Voice note';
    case 'document':
      if (msg.file_name) {
        return t
          ? t('messages.documentPreview', { name: msg.file_name })
          : `Document: ${msg.file_name}`;
      }
      return caption
        ? t
          ? t('messages.documentPreview', { name: caption })
          : `Document: ${caption}`
        : t
        ? t('messages.document', 'Document')
        : 'Document';
    case 'location':
      return (
        msg.location_name ||
        caption ||
        (t ? t('messages.sharedLocation', 'Shared location') : 'Shared location')
      );
    default:
      return caption || (t ? t('messages.messageFallback', 'Message') : 'Message');
  }
}

export interface UploadChatMediaParams {
  conversationId: number;
  file: {
    uri: string;
    name: string;
    type: string;
  };
  messageType: ChatUploadMediaType;
  content?: string;
  replyTo?: number;
  clientMessageId?: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export interface AttachmentLinkResponse {
  file_url: string;
  file_name: string | null;
  file_size: number | null;
  expires_in: number;
}

export interface Conversation {
  id: number;
  participants: number[];
  participants_details: ChatUser[];
  created_at: string;
  updated_at: string;
  is_group: boolean;
  group_name: string;
  group_icon: string | null;
  group_icon_url: string | null;
  last_message: ChatMessage | null;
  unread_count: number;
}

const normalizeUser = (u: ChatUser): ChatUser => ({
  ...u,
  profile_picture: resolveMediaUrl(u.profile_picture) || null,
});

const normalizeMessage = (m: ChatMessage): ChatMessage => ({
  ...m,
  sender_details: m.sender_details ? normalizeUser(m.sender_details) : m.sender_details,
  file_url: resolveMediaUrl(m.file_url) || m.file_url,
});

const normalizeConversation = (c: Conversation): Conversation => ({
  ...c,
  participants_details: (c.participants_details || []).map(normalizeUser),
  last_message: c.last_message ? normalizeMessage(c.last_message) : null,
});

export const fetchConversations = async (): Promise<Conversation[]> => {
  const res = await apiClient.get<{ results: Conversation[] } | Conversation[]>('chat/conversations/');
  const list = Array.isArray(res.data) ? res.data : (res.data.results ?? []);
  return list.map(normalizeConversation);
};

export const fetchConversationDetail = async (id: number): Promise<Conversation> => {
  const res = await apiClient.get<Conversation>(`chat/conversations/${id}/`);
  return normalizeConversation(res.data);
};

export const fetchMessages = async (conversationId: number, page = 1): Promise<ChatMessage[]> => {
  const res = await apiClient.get<{ results: ChatMessage[] } | ChatMessage[]>(
    `chat/messages/?conversation=${conversationId}&ordering=created_at&page=${page}`
  );
  const list = Array.isArray(res.data) ? res.data : (res.data.results ?? []);
  return list.map(normalizeMessage);
};

export const sendMessage = async (
  conversationId: number,
  content: string,
  replyTo?: number
): Promise<ChatMessage> => {
  const res = await apiClient.post<ChatMessage>('chat/messages/', {
    conversation: conversationId,
    content,
    message_type: 'text',
    ...(replyTo ? { reply_to: replyTo } : {}),
  });
  return normalizeMessage(res.data);
};

export const uploadChatMedia = async ({
  conversationId,
  file,
  messageType,
  content = '',
  replyTo,
  clientMessageId,
  onProgress,
  signal,
}: UploadChatMediaParams): Promise<ChatMessage> => {
  const form = new FormData();
  form.append('conversation', String(conversationId));
  form.append('message_type', messageType);
  form.append('content', content);
  if (replyTo) {
    form.append('reply_to', String(replyTo));
  }
  if (clientMessageId) {
    form.append('client_message_id', clientMessageId);
  }
  form.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);

  const res = await apiClient.post<ChatMessage>('chat/messages/upload_media/', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
    signal,
    onUploadProgress: (evt) => {
      if (!onProgress) return;
      if (evt.total && evt.total > 0) {
        onProgress(Math.min(100, Math.round((evt.loaded * 100) / evt.total)));
      }
    },
  });
  return normalizeMessage(res.data);
};

export const refreshAttachmentLink = async (
  messageId: number
): Promise<AttachmentLinkResponse> => {
  const res = await apiClient.post<AttachmentLinkResponse>(
    `chat/messages/${messageId}/attachment-link/`
  );
  return {
    ...res.data,
    file_url: resolveMediaUrl(res.data.file_url) || res.data.file_url,
  };
};

export const getOrCreateConversation = async (participantId: number): Promise<Conversation> => {
  const res = await apiClient.post<Conversation>('chat/conversations/', {
    participants: [participantId],
  });
  return normalizeConversation(res.data);
};

export const markAsRead = async (conversationId: number): Promise<void> => {
  await apiClient.post(`chat/conversations/${conversationId}/mark_read/`);
};

export const searchChatUsers = async (query: string): Promise<ChatUser[]> => {
  const res = await apiClient.get<ChatUser[]>(
    `chat/conversations/search_users/?q=${encodeURIComponent(query.trim())}`
  );
  return (res.data || []).map(normalizeUser);
};

export const reactToMessage = async (messageId: number, reaction: string): Promise<void> => {
  await apiClient.post(`chat/messages/${messageId}/react/`, { reaction });
};

export const unreactToMessage = async (messageId: number): Promise<void> => {
  await apiClient.delete(`chat/messages/${messageId}/unreact/`);
};

export const editChatMessage = async (messageId: number, content: string): Promise<ChatMessage> => {
  const res = await apiClient.patch<ChatMessage>(`chat/messages/${messageId}/`, { content });
  return normalizeMessage(res.data);
};

export const deleteChatMessage = async (messageId: number): Promise<void> => {
  await apiClient.delete(`chat/messages/${messageId}/`);
};
