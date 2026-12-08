import { Router } from 'express';
import { requireAuth } from '../../shared/middlewares/auth.middleware';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../shared/middlewares/validate.middleware';
import { reviewsController } from './reviews.controller';
import {
  createReviewSchema,
  listReviewsQuerySchema,
  reviewUserParamSchema,
} from './reviews.schema';

export const reviewsRouter = Router();

reviewsRouter.post(
  '/',
  requireAuth,
  validateBody(createReviewSchema),
  reviewsController.create
);

reviewsRouter.get(
  '/user/:userId',
  validateParams(reviewUserParamSchema),
  validateQuery(listReviewsQuerySchema),
  reviewsController.listForUser
);