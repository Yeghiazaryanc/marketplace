import { NotificationType, Prisma } from '@prisma/client';

export interface RealtimeMessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  readAt: string | null;
  createdAt: string;
}

export interface RealtimeNotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: Prisma.JsonValue | null;
  isRead: boolean;
  createdAt: string;
}

export interface MessageNewEventPayload {
  conversationId: string;
  message: RealtimeMessageDto;
}

export interface MessagesReadEventPayload {
  conversationId: string;
  readByUserId: string;
  readAt: string;
}

export interface NotificationNewEventPayload {
  notification: RealtimeNotificationDto;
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
  'message:new': (payload: MessageNewEventPayload) => void;
  'messages:read': (payload: MessagesReadEventPayload) => void;
  'notification:new': (payload: NotificationNewEventPayload) => void;
  'typing:start': (payload: TypingEventPayload) => void;
  'typing:stop': (payload: TypingEventPayload) => void;
}

export interface ClientToServerEvents {
  'typing:start': (payload: ClientTypingPayload) => void;
  'typing:stop': (payload: ClientTypingPayload) => void;
}

export interface SocketData {
  userId: string;
  tokenVersion: number;
}

export interface RealtimeEmitter {
  emitToUser<K extends keyof ServerToClientEvents>(
    userId: string,
    event: K,
    payload: Parameters<ServerToClientEvents[K]>[0]
  ): void;
}