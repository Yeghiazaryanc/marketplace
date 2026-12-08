import { z } from 'zod';

export const createReviewSchema = z.object({
  orderId: z.string().uuid('Invalid orderId format'),
  rating: z.number().int('Rating must be an integer').min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(1000, 'Comment must be at most 1000 characters')
    .optional(),
});

export const reviewUserParamSchema = z.object({
  userId: z.string().uuid('Invalid userId format'),
});

export const listReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type ReviewUserParam = z.infer<typeof reviewUserParamSchema>;
export type ListReviewsQuery = z.infer<typeof listReviewsQuerySchema>;