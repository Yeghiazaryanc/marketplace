import type { NotificationItem } from './notificationTypes';

function getMetadataString(
  metadata: Record<string, unknown> | null | undefined,
  key: string
): string | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const val = metadata[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

/**
 * Maps each NotificationType + metadata payload to its exact deep-link route.
 */
export function getNotificationTargetRoute(
  notification: Pick<NotificationItem, 'type' | 'metadata'>
): string {
  switch (notification.type) {
    case 'NEW_MESSAGE': {
      const conversationId = getMetadataString(
        notification.metadata,
        'conversationId'
      );
      return conversationId
        ? `/account/messages?conversationId=${encodeURIComponent(conversationId)}`
        : '/account/messages';
    }

    case 'ORDER_PAID':
      return '/account/purchases?tab=sales';

    case 'ORDER_RESERVED':
      return '/account/purchases';

    case 'NEW_REVIEW':
      return '/account/profile';

    case 'LISTING_FAVORITED': {
      const listingId = getMetadataString(notification.metadata, 'listingId');
      return listingId ? `/listings/${encodeURIComponent(listingId)}` : '/account/listings';
    }

    case 'SYSTEM':
    default:
      return '/account/notifications';
  }
}

/**
 * Formats unread counts for Navbar / Sidebar badges with a 99+ cap.
 */
export function formatUnreadBadge(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  const normalized = Math.floor(count);
  return normalized > 99 ? '99+' : String(normalized);
}

/**
 * Suppresses live toast banners ONLY when a NEW_MESSAGE notification arrives
 * for the exact conversation currently open on /account/messages.
 */
export function shouldSuppressNotificationToast(
  notification: Pick<NotificationItem, 'type' | 'metadata'>,
  activeConversationId: string | null,
  currentPathname: string
): boolean {
  if (notification.type !== 'NEW_MESSAGE') return false;
  if (!activeConversationId) return false;
  if (!currentPathname.startsWith('/account/messages')) return false;

  const incomingConvId = getMetadataString(
    notification.metadata,
    'conversationId'
  );
  return incomingConvId !== null && incomingConvId === activeConversationId;
}