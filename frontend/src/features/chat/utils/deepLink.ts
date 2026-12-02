import type { Conversation } from '../services/chatService';

export type ChatDeepLinkIntent =
  | { kind: 'none' }
  | { kind: 'conversation'; conversationId: number; key: string }
  | { kind: 'user'; userId: number; source: 'search' | 'state'; key: string }
  | { kind: 'invalid'; target: 'conversation' | 'user'; rawValue: string; key: string };

export interface ParsedIdParam {
  present: boolean;
  valid: boolean;
  id: number | null;
  rawValue: string;
}

/**
 * Validates URL/state numeric identifiers cleanly without coercing decimals,
 * whitespace strings, zero, or negative integers into valid IDs.
 */
export function parsePositiveIntParam(raw: unknown): ParsedIdParam {
  if (raw === null || raw === undefined) {
    return { present: false, valid: false, id: null, rawValue: '' };
  }

  const rawValue =
    typeof raw === 'number' || typeof raw === 'string' ? String(raw).trim() : '';
  if (!rawValue) {
    return { present: true, valid: false, id: null, rawValue: '' };
  }

  if (!/^\d+$/.test(rawValue)) {
    return { present: true, valid: false, id: null, rawValue };
  }

  const parsed = Number(rawValue);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return { present: true, valid: false, id: null, rawValue };
  }

  return { present: true, valid: true, id: parsed, rawValue };
}

/**
 * Resolves incoming `/messages` navigation contracts in priority order:
 * 1. `?conversation=CONVERSATION_ID`
 * 2. `?user=USER_ID`
 * 3. `location.state?.userId`
 */
export function parseChatDeepLink(
  searchParams: URLSearchParams,
  locationState: unknown
): ChatDeepLinkIntent {
  const rawConversation = searchParams.get('conversation');
  if (rawConversation !== null) {
    const parsed = parsePositiveIntParam(rawConversation);
    if (parsed.valid && parsed.id !== null) {
      return {
        kind: 'conversation',
        conversationId: parsed.id,
        key: `conversation:${parsed.id}`,
      };
    }
    return {
      kind: 'invalid',
      target: 'conversation',
      rawValue: parsed.rawValue,
      key: `invalid:conversation:${parsed.rawValue}`,
    };
  }

  const rawUser = searchParams.get('user');
  if (rawUser !== null) {
    const parsed = parsePositiveIntParam(rawUser);
    if (parsed.valid && parsed.id !== null) {
      return {
        kind: 'user',
        userId: parsed.id,
        source: 'search',
        key: `user-param:${parsed.id}`,
      };
    }
    return {
      kind: 'invalid',
      target: 'user',
      rawValue: parsed.rawValue,
      key: `invalid:user:${parsed.rawValue}`,
    };
  }

  const stateObj =
    locationState && typeof locationState === 'object'
      ? (locationState as { userId?: unknown })
      : null;

  if (stateObj && stateObj.userId !== undefined && stateObj.userId !== null) {
    const parsed = parsePositiveIntParam(stateObj.userId);
    if (parsed.valid && parsed.id !== null) {
      return {
        kind: 'user',
        userId: parsed.id,
        source: 'state',
        key: `user-state:${parsed.id}`,
      };
    }
    return {
      kind: 'invalid',
      target: 'user',
      rawValue: parsed.rawValue,
      key: `invalid:state-user:${parsed.rawValue}`,
    };
  }

  return { kind: 'none' };
}

export function findConversationById(
  conversations: Conversation[],
  conversationId: number
): Conversation | undefined {
  return conversations.find((conv) => conv.id === conversationId);
}

export function findDirectConversationWithUser(
  conversations: Conversation[],
  userId: number
): Conversation | undefined {
  return conversations.find(
    (conv) =>
      !conv.is_group &&
      (conv.participants?.includes(userId) ||
        conv.participants_details?.some((participant) => participant.id === userId))
  );
}
