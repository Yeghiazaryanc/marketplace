import { Router } from 'express';
import { requireAuth } from '../../shared/middlewares/auth.middleware';
import {
  validateParams,
  validateQuery,
} from '../../shared/middlewares/validate.middleware';
import { notificationsController } from './notifications.controller';
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from './notifications.schema';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get(
  '/',
  validateQuery(listNotificationsQuerySchema),
  notificationsController.list
);

// Static routes MUST be registered before /:id
notificationsRouter.get('/unread-count', notificationsController.unreadCount);
notificationsRouter.patch('/read-all', notificationsController.markAllAsRead);

notificationsRouter.patch(
  '/:id/read',
  validateParams(notificationIdParamSchema),
  notificationsController.markAsRead
);