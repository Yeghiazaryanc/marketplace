import type { ChatMessage } from '../../features/chat/chatTypes';
import type { NotificationItem } from '../../features/notifications/notificationTypes';

export interface MessageNewPayload {
  conversationId: string;
  message: ChatMessage;
}

export interface MessagesReadPayload {
  conversationId: string;
  readByUserId: string;
  readAt: string;
}

export interface NotificationNewPayload {
  notification: NotificationItem;
  unreadCount: number;
}

export interface TypingEventPayload {
  conversationId: string;
  userId: string;
}

export interface ClientTypingPayload {
  conversationId: string;
}

export interface ServerToClientEvents {
  'message:new': (payload: MessageNewPayload) => void;
  'messages:read': (payload: MessagesReadPayload) => void;
  'notification:new': (payload: NotificationNewPayload) => void;
  'typing:start': (payload: TypingEventPayload) => void;
  'typing:stop': (payload: TypingEventPayload) => void;
}

export interface ClientToServerEvents {
  'typing:start': (payload: ClientTypingPayload) => void;
  'typing:stop': (payload: ClientTypingPayload) => void;
}