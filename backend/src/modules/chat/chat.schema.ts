import { z } from 'zod';

export const createConversationSchema = z.object({
  listingId: z.string().uuid('Invalid listingId format'),
});

export const conversationIdParamSchema = z.object({
  id: z.string().uuid('Invalid conversation ID format'),
});

export const listMessagesQuerySchema = z.object({
  before: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.string().uuid('Invalid cursor message ID').optional()
  ),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message must be at most 2000 characters'),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type ConversationIdParam = z.infer<typeof conversationIdParamSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;