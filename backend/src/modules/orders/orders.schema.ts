import { z } from 'zod';

export const createCheckoutSchema = z.object({
  listingId: z.string().uuid('Invalid listingId format'),
});

export const orderIdParamSchema = z.object({
  id: z.string().uuid('Invalid order ID format'),
});

export const sessionIdParamSchema = z.object({
  stripeSessionId: z.string().trim().min(5, 'Invalid stripeSessionId'),
});

export const myOrdersQuerySchema = z.object({
  role: z.enum(['buyer', 'seller']).default('buyer'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const idempotencyKeyHeaderSchema = z
  .string()
  .trim()
  .min(8, 'Idempotency-Key header must be at least 8 characters')
  .max(128, 'Idempotency-Key header must be at most 128 characters')
  .regex(
    /^[a-zA-Z0-9_\-:.]+$/,
    'Idempotency-Key contains invalid characters'
  );

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;
export type OrderIdParam = z.infer<typeof orderIdParamSchema>;
export type SessionIdParam = z.infer<typeof sessionIdParamSchema>;
export type MyOrdersQuery = z.infer<typeof myOrdersQuerySchema>;