import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import {
  CreateListingInput,
  ListingIdParam,
  ListListingsQuery,
  MyListingsQuery,
  UpdateListingInput,
} from './listings.schema';
import { listingsService, ListingsService } from './listings.service';

export class ListingsController {
  constructor(private readonly service: ListingsService = listingsService) {}

  list = asyncHandler(async (req: Request, res: Response) => {
    const query = req.validatedQuery as ListListingsQuery;
    const result = await this.service.listListings(query, req.user?.id);
    res.status(200).json({
      data: result,
    });
  });

  listMine = asyncHandler(async (req: Request, res: Response) => {
    const query = req.validatedQuery as MyListingsQuery;
    const result = await this.service.listMyListings(req.user!.id, query);
    res.status(200).json({
      data: result,
    });
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as ListingIdParam;
    const listing = await this.service.getListingById(id, req.user?.id);
    res.status(200).json({
      data: { listing },
    });
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const listing = await this.service.createListing(
      req.user!.id,
      req.body as CreateListingInput
    );
    res.status(201).json({
      data: { listing },
    });
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as ListingIdParam;
    const listing = await this.service.updateListing(
      id,
      req.user!.id,
      req.body as UpdateListingInput
    );
    res.status(200).json({
      data: { listing },
    });
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as ListingIdParam;
    await this.service.deleteListing(id, req.user!.id);
    res.status(200).json({
      data: { deleted: true, id },
    });
  });
}

export const listingsController = new ListingsController();