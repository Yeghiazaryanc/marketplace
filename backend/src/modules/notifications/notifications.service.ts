import { Notification, NotificationType, Prisma } from '@prisma/client';
import { logger } from '../../config/logger';
import { realtimeEmitter } from '../../infrastructure/socket/socket.server';
import {
  RealtimeEmitter,
  RealtimeNotificationDto,
} from '../../infrastructure/socket/socket.types';
import { AppError } from '../../shared/errors/AppError';
import { DomainNotifier, NotifyPayload } from '../../shared/types/notifier';
import {
  notificationsRepository,
  NotificationsRepository,
} from './notifications.repository';
import { ListNotificationsQuery } from './notifications.schema';

export interface NotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: Prisma.JsonValue | null;
  isRead: boolean;
  createdAt: Date;
}

function toNotificationDto(record: Notification): NotificationDto {
  return {
    id: record.id,
    userId: record.userId,
    type: record.type,
    title: record.title,
    body: record.body,
    metadata: record.metadata,
    isRead: record.isRead,
    createdAt: record.createdAt,
  };
}

function toRealtimeNotificationDto(
  record: Notification
): RealtimeNotificationDto {
  return {
    id: record.id,
    userId: record.userId,
    type: record.type,
    title: record.title,
    body: record.body,
    metadata: record.metadata,
    isRead: record.isRead,
    createdAt: record.createdAt.toISOString(),
  };
}

export class NotificationsService implements DomainNotifier {
  constructor(
    private readonly repository: NotificationsRepository = notificationsRepository,
    private emitter: RealtimeEmitter = realtimeEmitter
  ) {}

  setEmitter(emitter: RealtimeEmitter): void {
    this.emitter = emitter;
  }

  async notify(
    payload: NotifyPayload
  ): Promise<{ notification: NotificationDto; unreadCount: number }> {
    const created = await this.repository.create({
      userId: payload.userId,
      type: payload.type,
      title: payload.title,
      body: payload.body,
      metadata: payload.metadata,
    });

    const unreadCount = await this.repository.countUnread(payload.userId);

    this.emitter.emitToUser(payload.userId, 'notification:new', {
      notification: toRealtimeNotificationDto(created),
      unreadCount,
    });

    return {
      notification: toNotificationDto(created),
      unreadCount,
    };
  }

  /**
   * Best-effort domain hook: persists and emits notification without ever failing
   * the primary HTTP/Webhook request if notification or socket delivery errors.
   */
  async notifyBestEffort(payload: NotifyPayload): Promise<void> {
    try {
      await this.notify(payload);
    } catch (error: unknown) {
      logger.warn(
        { err: error, userId: payload.userId, type: payload.type },
        'Best-effort notification delivery failed'
      );
    }
  }

  async listNotifications(
    userId: string,
    query: ListNotificationsQuery
  ): Promise<{
    items: NotificationDto[];
    unreadCount: number;
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const { items, total, unreadCount } = await this.repository.findPaginated(
      userId,
      query
    );

    return {
      items: items.map(toNotificationDto),
      unreadCount,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  async getUnreadCount(userId: string): Promise<{ unreadCount: number }> {
    const unreadCount = await this.repository.countUnread(userId);
    return { unreadCount };
  }

  async markAsRead(
    notificationId: string,
    actorUserId: string
  ): Promise<{ notification: NotificationDto; unreadCount: number }> {
    const existing = await this.repository.findById(notificationId);
    if (!existing) {
      throw AppError.notFound('Notification not found');
    }

    if (existing.userId !== actorUserId) {
      throw AppError.forbidden(
        'You do not have permission to update this notification'
      );
    }

    const updated = existing.isRead
      ? existing
      : await this.repository.markAsRead(notificationId);
    const unreadCount = await this.repository.countUnread(actorUserId);

    return {
      notification: toNotificationDto(updated),
      unreadCount,
    };
  }

  async markAllAsRead(actorUserId: string): Promise<{ unreadCount: 0 }> {
    await this.repository.markAllAsRead(actorUserId);
    return { unreadCount: 0 };
  }

  async markConversationMessageNotificationsRead(
    userId: string,
    conversationId: string
  ): Promise<void> {
    await this.repository.markConversationMessageNotificationsAsRead(
      userId,
      conversationId
    );
  }
}

export const notificationsService = new NotificationsService();