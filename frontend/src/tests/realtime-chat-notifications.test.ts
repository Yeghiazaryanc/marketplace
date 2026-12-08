import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../features/chat/chatTypes';
import {
  applyReadReceiptToMessages,
  getLastReadOwnMessageId,
  getTotalUnreadMessagesCount,
  mergeUniqueMessages,
  MESSAGE_MAX_LENGTH,
  shouldSubmitComposerKey,
  validateMessageDraft,
} from '../features/chat/chatUtils';
import {
  formatUnreadBadge,
  getNotificationTargetRoute,
  shouldSuppressNotificationToast,
} from '../features/notifications/notificationUtils';

describe('Chat message deduplication & chronological merge', () => {
  const m1: ChatMessage = {
    id: 'msg-1',
    conversationId: 'conv-1',
    senderId: 'buyer',
    content: 'Hello',
    readAt: null,
    createdAt: '2026-12-08T10:00:00.000Z',
  };
  const m2: ChatMessage = {
    id: 'msg-2',
    conversationId: 'conv-1',
    senderId: 'seller',
    content: 'Hi there!',
    readAt: null,
    createdAt: '2026-12-08T10:01:00.000Z',
  };
  const m3: ChatMessage = {
    id: 'msg-3',
    conversationId: 'conv-1',
    senderId: 'buyer',
    content: 'Still available?',
    readAt: null,
    createdAt: '2026-12-08T10:02:00.000Z',
  };

  it('deduplicates by message.id and preserves chronological order across socket + HTTP echo', () => {
    const merged = mergeUniqueMessages(
      [m3, m1],
      [
        { ...m1, readAt: '2026-12-08T10:01:30.000Z' },
        m2,
        m3,
      ]
    );

    expect(merged.map((m) => m.id)).toEqual(['msg-1', 'msg-2', 'msg-3']);
    expect(merged[0]?.readAt).toBe('2026-12-08T10:01:30.000Z');
  });

  it('applies read receipts to messages sent by the other participant and locates last read own message', () => {
    const readAt = '2026-12-08T10:05:00.000Z';
    const updated = applyReadReceiptToMessages([m1, m2, m3], 'seller', readAt);

    expect(updated[0]?.readAt).toBe(readAt);
    expect(updated[1]?.readAt).toBeNull();
    expect(updated[2]?.readAt).toBe(readAt);
    expect(getLastReadOwnMessageId(updated, 'buyer')).toBe('msg-3');
    expect(getLastReadOwnMessageId(updated, 'seller')).toBeNull();
  });
});

describe('Chat composer validation & keyboard behavior', () => {
  it('validates trimmed content and enforces 2000-character limit', () => {
    expect(validateMessageDraft('   ').valid).toBe(false);
    expect(
      validateMessageDraft('a'.repeat(MESSAGE_MAX_LENGTH + 1)).valid
    ).toBe(false);

    const ok = validateMessageDraft('  Is the charger included?  ');
    expect(ok).toEqual({ valid: true, trimmed: 'Is the charger included?' });
  });

  it('submits on Enter and inserts newline on Shift+Enter', () => {
    expect(shouldSubmitComposerKey({ key: 'Enter', shiftKey: false })).toBe(
      true
    );
    expect(shouldSubmitComposerKey({ key: 'Enter', shiftKey: true })).toBe(
      false
    );
    expect(
      shouldSubmitComposerKey({
        key: 'Enter',
        shiftKey: false,
        isComposing: true,
      })
    ).toBe(false);
    expect(shouldSubmitComposerKey({ key: 'a', shiftKey: false })).toBe(false);
  });
});

describe('Notification route mapping', () => {
  it('maps NEW_MESSAGE, ORDER_PAID, and NEW_REVIEW to their deep-link routes', () => {
    expect(
      getNotificationTargetRoute({
        type: 'NEW_MESSAGE',
        metadata: { conversationId: 'conv-42' },
      })
    ).toBe('/account/messages?conversationId=conv-42');

    expect(
      getNotificationTargetRoute({
        type: 'NEW_MESSAGE',
        metadata: null,
      })
    ).toBe('/account/messages');

    expect(
      getNotificationTargetRoute({
        type: 'ORDER_PAID',
        metadata: { orderId: 'ord-99' },
      })
    ).toBe('/account/purchases?tab=sales');

    expect(
      getNotificationTargetRoute({
        type: 'NEW_REVIEW',
        metadata: { reviewId: 'rev-7', rating: 5 },
      })
    ).toBe('/account/profile');
  });
});

describe('Unread badges & active-conversation toast suppression', () => {
  it('formats unread badge counts with a 99+ cap and sums conversation unread counts', () => {
    expect(formatUnreadBadge(0)).toBeNull();
    expect(formatUnreadBadge(-3)).toBeNull();
    expect(formatUnreadBadge(7)).toBe('7');
    expect(formatUnreadBadge(99)).toBe('99');
    expect(formatUnreadBadge(142)).toBe('99+');

    expect(
      getTotalUnreadMessagesCount([
        { unreadCount: 2 },
        { unreadCount: 0 },
        { unreadCount: 5 },
      ])
    ).toBe(7);
  });

  it('suppresses toast ONLY when viewing the exact same conversation on /account/messages', () => {
    const msgNotif = {
      type: 'NEW_MESSAGE' as const,
      metadata: { conversationId: 'conv-abc' },
    };

    expect(
      shouldSuppressNotificationToast(msgNotif, 'conv-abc', '/account/messages')
    ).toBe(true);

    expect(
      shouldSuppressNotificationToast(msgNotif, 'conv-xyz', '/account/messages')
    ).toBe(false);

    expect(
      shouldSuppressNotificationToast(msgNotif, 'conv-abc', '/discover')
    ).toBe(false);

    expect(
      shouldSuppressNotificationToast(
        { type: 'ORDER_PAID', metadata: { conversationId: 'conv-abc' } },
        'conv-abc',
        '/account/messages'
      )
    ).toBe(false);
  });
});