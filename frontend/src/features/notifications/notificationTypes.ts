import type { PaginationMeta } from '../listings/listingTypes';

export type NotificationType =
  | 'NEW_MESSAGE'
  | 'ORDER_RESERVED'
  | 'ORDER_PAID'
  | 'NEW_REVIEW'
  | 'LISTING_FAVORITED'
  | 'SYSTEM';

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsListResponse {
  data: {
    items: NotificationItem[];
    unreadCount: number;
    meta: PaginationMeta;
  };
}

export interface UnreadCountResponse {
  data: {
    unreadCount: number;
  };
}

export interface MarkNotificationReadResponse {
  data: {
    notification: NotificationItem;
    unreadCount: number;
  };
}

export interface MarkAllNotificationsReadResponse {
  data: {
    unreadCount: 0;
  };
}

export interface NotificationsQueryArgs {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}