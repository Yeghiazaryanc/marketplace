import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import {
  CreateReviewInput,
  ListReviewsQuery,
  ReviewUserParam,
} from './reviews.schema';
import { reviewsService, ReviewsService } from './reviews.service';

export class ReviewsController {
  constructor(private readonly service: ReviewsService = reviewsService) {}

  create = asyncHandler(async (req: Request, res: Response) => {
    const review = await this.service.createReview(
      req.user!.id,
      req.body as CreateReviewInput
    );
    res.status(201).json({ data: { review } });
  });

  listForUser = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.validatedParams as ReviewUserParam;
    const query = req.validatedQuery as ListReviewsQuery;
    const result = await this.service.listUserReviews(
      userId,
      query.page,
      query.limit
    );
    res.status(200).json({ data: result });
  });
}

export const reviewsController = new ReviewsController();