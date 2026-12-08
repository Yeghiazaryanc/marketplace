import { Router } from 'express';
import { requireAuth } from '../../shared/middlewares/auth.middleware';
import {
  validateParams,
  validateQuery,
} from '../../shared/middlewares/validate.middleware';
import { favoritesController } from './favorites.controller';
import {
  favoriteListingParamSchema,
  listFavoritesQuerySchema,
} from './favorites.schema';

export const favoritesRouter = Router();

favoritesRouter.use(requireAuth);

favoritesRouter.get(
  '/',
  validateQuery(listFavoritesQuerySchema),
  favoritesController.list
);
favoritesRouter.post(
  '/:listingId',
  validateParams(favoriteListingParamSchema),
  favoritesController.add
);
favoritesRouter.delete(
  '/:listingId',
  validateParams(favoriteListingParamSchema),
  favoritesController.remove
);