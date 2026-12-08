import { ListingCategory, ListingCondition, ListingStatus } from '@prisma/client';
import { z } from 'zod';

const optionalTrimmedString = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().optional()
);

const optionalNonNegativeInt = z.preprocess(
  (val) => (val === undefined || val === null || val === '' ? undefined : val),
  z.coerce.number().int().min(0).optional()
);

const optionalEnum = <T extends Record<string, string>>(enumObj: T) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.nativeEnum(enumObj).optional()
  );

export const listingIdParamSchema = z.object({
  id: z.string().uuid('Invalid listing ID format'),
});

export const listListingsQuerySchema = z
  .object({
    q: optionalTrimmedString.pipe(z.string().max(120).optional()),
    category: optionalEnum(ListingCategory),
    condition: optionalEnum(ListingCondition),
    minPriceCents: optionalNonNegativeInt,
    maxPriceCents: optionalNonNegativeInt,
    status: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.nativeEnum(ListingStatus).default(ListingStatus.AVAILABLE)
    ),
    sellerId: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().uuid('Invalid sellerId format').optional()
    ),
    sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .refine(
    (data) =>
      data.minPriceCents === undefined ||
      data.maxPriceCents === undefined ||
      data.minPriceCents <= data.maxPriceCents,
    {
      message: 'minPriceCents cannot be greater than maxPriceCents',
      path: ['minPriceCents'],
    }
  );

export const myListingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createListingSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(4000),
  priceCents: z
    .number()
    .int('priceCents must be an integer')
    .positive('priceCents must be greater than 0')
    .max(100_000_000, 'Price exceeds maximum allowed value'),
  category: z.nativeEnum(ListingCategory),
  condition: z.nativeEnum(ListingCondition),
  images: z
    .array(z.string().trim().url('Each image must be a valid URL').max(2048))
    .min(1, 'At least 1 image URL is required')
    .max(5, 'At most 5 image URLs are allowed'),
});

export const updateListingSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    description: z.string().trim().min(10).max(4000).optional(),
    priceCents: z.number().int().positive().max(100_000_000).optional(),
    category: z.nativeEnum(ListingCategory).optional(),
    condition: z.nativeEnum(ListingCondition).optional(),
    images: z
      .array(z.string().trim().url('Each image must be a valid URL').max(2048))
      .min(1)
      .max(5)
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export type ListingIdParam = z.infer<typeof listingIdParamSchema>;
export type ListListingsQuery = z.infer<typeof listListingsQuerySchema>;
export type MyListingsQuery = z.infer<typeof myListingsQuerySchema>;
export type CreateListingInput = z.infer<typeof createListingSchema>;
export type UpdateListingInput = z.infer<typeof updateListingSchema>;