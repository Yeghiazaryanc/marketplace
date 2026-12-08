import { ListingCategory, ListingCondition } from '@prisma/client';
import { z } from 'zod';

export const EMBEDDING_DIMENSIONS = 1536;

export interface AiTokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ConciergeHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ConciergeStreamParams {
  systemPrompt: string;
  userPrompt: string;
  history: ConciergeHistoryMessage[];
  signal: AbortSignal;
  onToken: (delta: string) => void;
}

export interface ConciergeStreamResult {
  finishReason: string;
  usage?: AiTokenUsage;
}

export interface GenerateListingDraftParams {
  imageUrl?: string;
  notes?: string;
  signal: AbortSignal;
}

export const aiListingDraftOutputSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(4000),
  category: z.nativeEnum(ListingCategory),
  condition: z.nativeEnum(ListingCondition),
  suggestedPriceCents: z.number().int().positive().max(100_000_000),
  reasoning: z.string().trim().min(3).max(600),
});

export type AiListingDraftOutput = z.infer<typeof aiListingDraftOutputSchema>;

export interface GenerateListingDraftResult {
  rawJson: unknown;
  usage?: AiTokenUsage;
}

export interface AiProvider {
  isConfigured(): boolean;
  createEmbedding(text: string, signal?: AbortSignal): Promise<number[]>;
  streamConciergeReply(
    params: ConciergeStreamParams
  ): Promise<ConciergeStreamResult>;
  generateListingDraft(
    params: GenerateListingDraftParams
  ): Promise<GenerateListingDraftResult>;
}