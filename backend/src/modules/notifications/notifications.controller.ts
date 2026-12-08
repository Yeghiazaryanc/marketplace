import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import {
  ListNotificationsQuery,
  NotificationIdParam,
} from './notifications.schema';
import {
  notificationsService,
  NotificationsService,
} from './notifications.service';

export class NotificationsController {
  constructor(
    private readonly service: NotificationsService = notificationsService
  ) {}

  list = asyncHandler(async (req: Request, res: Response) => {
    const query = req.validatedQuery as ListNotificationsQuery;
    const result = await this.service.listNotifications(req.user!.id, query);
    res.status(200).json({ data: result });
  });

  unreadCount = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.service.getUnreadCount(req.user!.id);
    res.status(200).json({ data: result });
  });

  markAsRead = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as NotificationIdParam;
    const result = await this.service.markAsRead(id, req.user!.id);
    res.status(200).json({ data: result });
  });

  markAllAsRead = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.service.markAllAsRead(req.user!.id);
    res.status(200).json({ data: result });
  });
}

export const notificationsController = new NotificationsController();