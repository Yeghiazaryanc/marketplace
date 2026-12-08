import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../shared/middlewares/auth.middleware';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../shared/middlewares/validate.middleware';
import { listingsController } from './listings.controller';
import {
  createListingSchema,
  listingIdParamSchema,
  listListingsQuerySchema,
  myListingsQuerySchema,
  updateListingSchema,
} from './listings.schema';

export const listingsRouter = Router();

// Static /me MUST be registered before /:id
listingsRouter.get(
  '/me',
  requireAuth,
  validateQuery(myListingsQuerySchema),
  listingsController.listMine
);

listingsRouter.get(
  '/',
  optionalAuth,
  validateQuery(listListingsQuerySchema),
  listingsController.list
);

listingsRouter.get(
  '/:id',
  optionalAuth,
  validateParams(listingIdParamSchema),
  listingsController.getById
);

listingsRouter.post(
  '/',
  requireAuth,
  validateBody(createListingSchema),
  listingsController.create
);

listingsRouter.patch(
  '/:id',
  requireAuth,
  validateParams(listingIdParamSchema),
  validateBody(updateListingSchema),
  listingsController.update
);

listingsRouter.delete(
  '/:id',
  requireAuth,
  validateParams(listingIdParamSchema),
  listingsController.remove
);