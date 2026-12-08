import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { FavoriteListingParam, ListFavoritesQuery } from './favorites.schema';
import { favoritesService, FavoritesService } from './favorites.service';

export class FavoritesController {
  constructor(private readonly service: FavoritesService = favoritesService) {}

  list = asyncHandler(async (req: Request, res: Response) => {
    const query = req.validatedQuery as ListFavoritesQuery;
    const result = await this.service.listFavorites(req.user!.id, query);
    res.status(200).json({
      data: result,
    });
  });

  add = asyncHandler(async (req: Request, res: Response) => {
    const { listingId } = req.validatedParams as FavoriteListingParam;
    const result = await this.service.addFavorite(req.user!.id, listingId);
    res.status(200).json({
      data: result,
    });
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    const { listingId } = req.validatedParams as FavoriteListingParam;
    const result = await this.service.removeFavorite(req.user!.id, listingId);
    res.status(200).json({
      data: result,
    });
  });
}

export const favoritesController = new FavoritesController();