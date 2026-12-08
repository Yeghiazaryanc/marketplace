import { Router } from 'express';
import { requireAuth } from '../../shared/middlewares/auth.middleware';
import { messageLimiter } from '../../shared/middlewares/rateLimit.middleware';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../shared/middlewares/validate.middleware';
import { chatController } from './chat.controller';
import {
  conversationIdParamSchema,
  createConversationSchema,
  listMessagesQuerySchema,
  sendMessageSchema,
} from './chat.schema';

export const chatRouter = Router();

chatRouter.use(requireAuth);

chatRouter.post(
  '/',
  validateBody(createConversationSchema),
  chatController.createOrGet
);

chatRouter.get('/', chatController.listConversations);

chatRouter.get(
  '/:id/messages',
  validateParams(conversationIdParamSchema),
  validateQuery(listMessagesQuerySchema),
  chatController.listMessages
);

chatRouter.post(
  '/:id/messages',
  messageLimiter,
  validateParams(conversationIdParamSchema),
  validateBody(sendMessageSchema),
  chatController.sendMessage
);

chatRouter.patch(
  '/:id/read',
  validateParams(conversationIdParamSchema),
  chatController.markRead
);