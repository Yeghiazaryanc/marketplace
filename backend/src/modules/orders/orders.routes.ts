import { Router } from 'express';
import { requireAuth } from '../../shared/middlewares/auth.middleware';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../shared/middlewares/validate.middleware';
import { ordersController } from './orders.controller';
import {
  createCheckoutSchema,
  myOrdersQuerySchema,
  orderIdParamSchema,
  sessionIdParamSchema,
} from './orders.schema';

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

ordersRouter.post(
  '/checkout',
  validateBody(createCheckoutSchema),
  ordersController.checkout
);

// Static /me and /by-session MUST come before /:id
ordersRouter.get(
  '/me',
  validateQuery(myOrdersQuerySchema),
  ordersController.listMine
);

ordersRouter.get(
  '/by-session/:stripeSessionId',
  validateParams(sessionIdParamSchema),
  ordersController.getBySessionId
);

ordersRouter.get(
  '/:id',
  validateParams(orderIdParamSchema),
  ordersController.getById
);

ordersRouter.post(
  '/:id/cancel',
  validateParams(orderIdParamSchema),
  ordersController.cancel
);