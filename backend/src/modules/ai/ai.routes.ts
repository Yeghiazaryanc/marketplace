import { RequestHandler, Router } from 'express';
import {
  optionalAuth,
  requireAuth,
} from '../../shared/middlewares/auth.middleware';
import { aiLimiter } from '../../shared/middlewares/rateLimit.middleware';
import { validateBody } from '../../shared/middlewares/validate.middleware';
import { aiController } from './ai.controller';
import {
  conciergeRequestSchema,
  listingDraftRequestSchema,
} from './ai.schema';

export function createAiRouter(limiter: RequestHandler = aiLimiter): Router {
  const router = Router();

  router.post(
    '/concierge',
    optionalAuth,
    limiter,
    validateBody(conciergeRequestSchema),
    aiController.concierge
  );

  router.post(
    '/listing-draft',
    requireAuth,
    limiter,
    validateBody(listingDraftRequestSchema),
    aiController.listingDraft
  );

  return router;
}

export const aiRouter = createAiRouter();