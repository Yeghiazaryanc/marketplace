import { z } from 'zod';

export const favoriteListingParamSchema = z.object({
  listingId: z.string().uuid('Invalid listingId format'),
});

export const listFavoritesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type FavoriteListingParam = z.infer<typeof favoriteListingParamSchema>;
export type ListFavoritesQuery = z.infer<typeof listFavoritesQuerySchema>;