import { Router } from 'express';
import { requireAuth } from '../../shared/middlewares/auth.middleware';
import { authLimiter } from '../../shared/middlewares/rateLimit.middleware';
import { validateBody, validateParams } from '../../shared/middlewares/validate.middleware';
import { usersController } from './users.controller';
import {
  changePasswordSchema,
  updateProfileSchema,
  usernameParamSchema,
} from './users.schema';

export const usersRouter = Router();

// Static /me routes MUST come before /:username
usersRouter.patch('/me', requireAuth, validateBody(updateProfileSchema), usersController.updateMe);
usersRouter.patch(
  '/me/password',
  requireAuth,
  authLimiter,
  validateBody(changePasswordSchema),
  usersController.changePassword
);
usersRouter.get('/:username', validateParams(usernameParamSchema), usersController.getPublicProfile);