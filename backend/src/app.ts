import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { aiRouter } from './modules/ai/ai.routes';
import { aiService } from './modules/ai/ai.service';
import { authRouter } from './modules/auth/auth.routes';
import { chatRouter } from './modules/chat/chat.routes';
import { favoritesRouter } from './modules/favorites/favorites.routes';
import { healthRouter } from './modules/health/health.routes';
import { listingsRouter } from './modules/listings/listings.routes';
import { listingsService } from './modules/listings/listings.service';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { ordersRouter } from './modules/orders/orders.routes';
import { reviewsRouter } from './modules/reviews/reviews.routes';
import { uploadsRouter } from './modules/uploads/uploads.routes';
import { usersRouter } from './modules/users/users.routes';
import { webhooksRouter } from './modules/webhooks/webhooks.routes';
import { errorHandler, notFoundHandler } from './shared/middlewares/error.middleware';
import { generalLimiter } from './shared/middlewares/rateLimit.middleware';
import { requestIdMiddleware } from './shared/middlewares/requestId.middleware';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);

  // Wire non-blocking listing embedding sync without circular imports
  listingsService.setEmbeddingSync(aiService);

  app.use(requestIdMiddleware);
  app.use(helmet());

  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.requestId ?? '',
      customProps: (req) => ({ requestId: req.requestId }),
      autoLogging: {
        ignore: (req) => req.url === '/api/v1/health',
      },
    })
  );

  // CRITICAL: Stripe webhook uses express.raw() and MUST be mounted BEFORE express.json()
  app.use('/api/v1/webhooks', webhooksRouter);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(generalLimiter);

  app.use('/api/v1', healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/uploads', uploadsRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/listings', listingsRouter);
  app.use('/api/v1/favorites', favoritesRouter);
  app.use('/api/v1/orders', ordersRouter);
  app.use('/api/v1/reviews', reviewsRouter);
  app.use('/api/v1/conversations', chatRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/ai', aiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}