import type { ChatMessage, Conversation, ReplyDetails } from '../services/chatService';
import { formatDate } from '../../../lib/utils/format.ts';

export interface GroupedMessages {
  date: string;
  displayDate: string;
  msgs: ChatMessage[];
}

export function formatConversationTimestamp(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday';
  }

  return formatDate(date, { day: '2-digit', month: 'short' });
}

export function formatMessageTimestamp(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function getConversationLastMessagePreview(msg: ChatMessage | null): string {
  if (!msg) return 'No messages yet';
  if (msg.is_deleted || msg.deleted_for_everyone) return 'Message deleted';
  switch (msg.message_type) {
    case 'image':
      return msg.content ? `Photo: ${msg.content}` : 'Photo attachment';
    case 'video':
      return msg.content ? `Video: ${msg.content}` : 'Video attachment';
    case 'audio':
      return 'Voice note';
    case 'document':
      return msg.file_name ? `Document: ${msg.file_name}` : 'Document attachment';
    case 'location':
      return msg.location_name || 'Shared location';
    default:
      return msg.content;
  }
}

export function dedupeAppendMessage(
  messages: ChatMessage[],
  incoming: ChatMessage
): ChatMessage[] {
  if (messages.some((m) => m.id === incoming.id)) {
    return messages;
  }
  return [...messages, incoming];
}

export function resolveReplyFallback(
  msg: ChatMessage,
  allMessages: ChatMessage[]
): ReplyDetails | null {
  if (msg.reply_to_details) return msg.reply_to_details;
  if (!msg.reply_to) return null;

  const target = allMessages.find((m) => m.id === msg.reply_to);
  if (!target) return null;

  return {
    id: target.id,
    content: getConversationLastMessagePreview(target),
    sender_name: target.sender_details?.full_name || target.sender_details?.username || 'User',
    message_type: target.message_type,
  };
}

export function applyReactionToMessage(
  messages: ChatMessage[],
  messageId: number,
  userId: number,
  reactionEmoji: string
): ChatMessage[] {
  return messages.map((m) => {
    if (m.id !== messageId) return m;
    const existing = m.reactions || [];
    const filtered = existing.filter((r) => r.user !== userId);
    return {
      ...m,
      reactions: [
        ...filtered,
        {
          id: Date.now(),
          message: m.id,
          user: userId,
          reaction: reactionEmoji,
        },
      ],
    };
  });
}

export function toggleUserReactionOnMessage(
  messages: ChatMessage[],
  messageId: number,
  userId: number,
  reactionEmoji: string
): { nextMessages: ChatMessage[]; removed: boolean } {
  let removed = false;
  const nextMessages = messages.map((m) => {
    if (m.id !== messageId) return m;
    const existing = m.reactions || [];
    const hasSame = existing.some((r) => r.user === userId && r.reaction === reactionEmoji);
    const filtered = existing.filter((r) => r.user !== userId);
    if (hasSame) {
      removed = true;
      return { ...m, reactions: filtered };
    }
    return {
      ...m,
      reactions: [
        ...filtered,
        { id: Date.now(), message: m.id, user: userId, reaction: reactionEmoji },
      ],
    };
  });
  return { nextMessages, removed };
}

export function applyEditedMessage(
  messages: ChatMessage[],
  messageId: number,
  content: string
): ChatMessage[] {
  return messages.map((m) =>
    m.id === messageId ? { ...m, content, is_edited: true } : m
  );
}

export function applyDeletedMessage(
  messages: ChatMessage[],
  messageId: number,
  deleteForEveryone: boolean
): ChatMessage[] {
  return messages.map((m) =>
    m.id === messageId
      ? { ...m, is_deleted: true, deleted_for_everyone: deleteForEveryone }
      : m
  );
}

export function updateConversationLastMessage(
  conversations: Conversation[],
  conversationId: number,
  message: ChatMessage,
  activeConversationId: number | null,
  incrementUnread: boolean
): Conversation[] {
  return conversations.map((conv) => {
    if (conv.id !== conversationId) return conv;
    const isActive = activeConversationId === conv.id;
    return {
      ...conv,
      last_message: message,
      unread_count: isActive
        ? 0
        : incrementUnread
        ? (conv.unread_count || 0) + 1
        : conv.unread_count,
    };
  });
}

export function syncConversationLastMessageMutation(
  conversations: Conversation[],
  conversationId: number,
  messageId: number,
  updater: (msg: ChatMessage) => ChatMessage
): Conversation[] {
  return conversations.map((conv) => {
    if (conv.id !== conversationId || !conv.last_message || conv.last_message.id !== messageId) {
      return conv;
    }
    return {
      ...conv,
      last_message: updater(conv.last_message),
    };
  });
}

export function filterConversationsByQuery(
  conversations: Conversation[],
  query: string,
  currentUserId?: number
): Conversation[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return conversations;

  return conversations.filter((conv) => {
    const other = conv.participants_details?.find((p) => p.id !== currentUserId);
    const displayName = conv.is_group
      ? conv.group_name
      : other?.full_name || other?.username || '';
    return displayName.toLowerCase().includes(normalized);
  });
}

export function groupMessagesByDate(
  messages: ChatMessage[],
  referenceNow = new Date()
): GroupedMessages[] {
  const todayKey = referenceNow.toDateString();
  const yesterday = new Date(referenceNow);
  yesterday.setDate(referenceNow.getDate() - 1);
  const yesterdayKey = yesterday.toDateString();

  return messages.reduce<GroupedMessages[]>((acc, msg) => {
    const dateObj = new Date(msg.created_at);
    const dateKey = Number.isNaN(dateObj.getTime()) ? 'Unknown' : dateObj.toDateString();

    let displayDate = 'Earlier';
    if (!Number.isNaN(dateObj.getTime())) {
      if (dateKey === todayKey) {
        displayDate = 'Today';
      } else if (dateKey === yesterdayKey) {
        displayDate = 'Yesterday';
      } else {
        displayDate = formatDate(dateObj, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
      }
    }

    const lastGroup = acc[acc.length - 1];
    if (!lastGroup || lastGroup.date !== dateKey) {
      acc.push({ date: dateKey, displayDate, msgs: [msg] });
    } else {
      lastGroup.msgs.push(msg);
    }
    return acc;
  }, []);
}
