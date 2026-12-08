import { z } from 'zod';

export const REVIEW_COMMENT_MAX_LENGTH = 1000;

export const reviewFormSchema = z.object({
  rating: z
    .number()
    .int('Please select a whole star rating')
    .min(1, 'Please select a rating from 1 to 5 stars')
    .max(5, 'Rating cannot exceed 5 stars'),
  comment: z
    .string()
    .transform((val) => val.trim())
    .refine(
      (val) => val.length <= REVIEW_COMMENT_MAX_LENGTH,
      `Comment must be at most ${REVIEW_COMMENT_MAX_LENGTH} characters`
    ),
});

export type ReviewFormInput = {
  rating: number;
  comment: string;
};

export const RATING_DESCRIPTIONS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very good',
  5: 'Excellent',
};