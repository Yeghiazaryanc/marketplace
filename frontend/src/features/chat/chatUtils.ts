import type { ChatMessage, ConversationSummary } from './chatTypes';

export const MESSAGE_MAX_LENGTH = 2000;

/**
 * Merges incoming or older messages with existing messages, deduplicating strictly
 * by message.id (preserving fresher readAt if present) and sorting chronologically.
 */
export function mergeUniqueMessages(
  existing: readonly ChatMessage[],
  incoming: readonly ChatMessage[]
): ChatMessage[] {
  const byId: Record<string, ChatMessage> = {};

  for (const msg of existing) {
    byId[msg.id] = msg;
  }

  for (const msg of incoming) {
    const prev = byId[msg.id];
    if (!prev) {
      byId[msg.id] = msg;
    } else {
      byId[msg.id] = {
        ...prev,
        ...msg,
        readAt: msg.readAt ?? prev.readAt,
      };
    }
  }

  return Object.values(byId).sort((a, b) => {
    const timeDiff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Marks messages sent by currentUserId (i.e. NOT by readByUserId) as read.
 */
export function applyReadReceiptToMessages(
  messages: readonly ChatMessage[],
  readByUserId: string,
  readAt: string
): ChatMessage[] {
  let changed = false;
  const next = messages.map((msg) => {
    if (msg.senderId !== readByUserId && msg.readAt === null) {
      changed = true;
      return { ...msg, readAt };
    }
    return msg;
  });
  return changed ? next : [...messages];
}

/**
 * Returns the ID of the most recent message sent by currentUserId that has been read.
 */
export function getLastReadOwnMessageId(
  messages: readonly ChatMessage[],
  currentUserId: string
): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg && msg.senderId === currentUserId && msg.readAt !== null) {
      return msg.id;
    }
  }
  return null;
}

export interface ComposerValidationResult {
  valid: boolean;
  trimmed: string;
  error?: string;
}

export function validateMessageDraft(raw: string): ComposerValidationResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { valid: false, trimmed, error: 'Message cannot be empty' };
  }
  if (trimmed.length > MESSAGE_MAX_LENGTH) {
    return {
      valid: false,
      trimmed,
      error: `Message must be at most ${MESSAGE_MAX_LENGTH} characters`,
    };
  }
  return { valid: true, trimmed };
}

/**
 * Enter submits the message; Shift+Enter inserts a newline.
 */
export function shouldSubmitComposerKey(event: {
  key: string;
  shiftKey: boolean;
  isComposing?: boolean;
}): boolean {
  if (event.isComposing) return false;
  return event.key === 'Enter' && !event.shiftKey;
}

export function getTotalUnreadMessagesCount(
  conversations: readonly Pick<ConversationSummary, 'unreadCount'>[]
): number {
  let total = 0;
  for (const conv of conversations) {
    total += Math.max(0, conv.unreadCount);
  }
  return total;
}

export function sortConversationsByLatest(
  conversations: readonly ConversationSummary[]
): ConversationSummary[] {
  return [...conversations].sort((a, b) => {
    const aTime = Date.parse(a.lastMessage?.createdAt ?? a.updatedAt);
    const bTime = Date.parse(b.lastMessage?.createdAt ?? b.updatedAt);
    return bTime - aTime;
  });
}

export function formatChatTimestamp(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '';

  const date = new Date(ts);
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}