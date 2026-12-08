import { Router } from 'express';
import { requireAuth } from '../../shared/middlewares/auth.middleware';
import { authLimiter } from '../../shared/middlewares/rateLimit.middleware';
import { validateBody } from '../../shared/middlewares/validate.middleware';
import { authController } from './auth.controller';
import { demoLoginSchema, loginSchema, registerSchema } from './auth.schema';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validateBody(registerSchema), authController.register);
authRouter.post('/login', authLimiter, validateBody(loginSchema), authController.login);
authRouter.post('/demo', authLimiter, validateBody(demoLoginSchema), authController.demo);
authRouter.post('/refresh', authLimiter, authController.refresh);
authRouter.post('/logout', authController.logout);
authRouter.post('/logout-all', requireAuth, authController.logoutAll);
authRouter.get('/me', requireAuth, authController.me);