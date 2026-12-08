import {
  Notification,
  NotificationType,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';

export interface CreateNotificationData {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Prisma.InputJsonObject;
}

export class NotificationsRepository {
  constructor(private db: PrismaClient = defaultPrisma) {}

  setDb(db: PrismaClient): void {
    this.db = db;
  }

  async create(data: CreateNotificationData): Promise<Notification> {
    return this.db.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        title: data.title,
        body: data.body,
        ...(data.metadata !== undefined ? { metadata: data.metadata } : {}),
      },
    });
  }

  async findById(id: string): Promise<Notification | null> {
    return this.db.notification.findUnique({ where: { id } });
  }

  async findPaginated(
    userId: string,
    options: { page: number; limit: number; unreadOnly?: boolean }
  ): Promise<{ items: Notification[]; total: number; unreadCount: number }> {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(options.unreadOnly ? { isRead: false } : {}),
    };

    const skip = (options.page - 1) * options.limit;

    const [items, total, unreadCount] = await Promise.all([
      this.db.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: options.limit,
      }),
      this.db.notification.count({ where }),
      this.db.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { items, total, unreadCount };
  }

  async countUnread(userId: string): Promise<number> {
    return this.db.notification.count({
      where: { userId, isRead: false },
    });
  }

  async markAsRead(id: string): Promise<Notification> {
    return this.db.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string): Promise<number> {
    const result = await this.db.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return result.count;
  }

  async markConversationMessageNotificationsAsRead(
    userId: string,
    conversationId: string
  ): Promise<number> {
    const result = await this.db.notification.updateMany({
      where: {
        userId,
        type: NotificationType.NEW_MESSAGE,
        isRead: false,
        metadata: {
          path: ['conversationId'],
          equals: conversationId,
        },
      },
      data: { isRead: true },
    });
    return result.count;
  }
}

export const notificationsRepository = new NotificationsRepository();