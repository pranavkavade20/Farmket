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
