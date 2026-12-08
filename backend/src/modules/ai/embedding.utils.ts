import { ListingCategory, ListingCondition } from '@prisma/client';
import { EMBEDDING_DIMENSIONS } from '../../infrastructure/ai/ai.types';

export interface ListingEmbeddingInput {
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory | string;
  condition: ListingCondition | string;
}

const CATEGORY_TEXT: Record<string, string> = {
  ELECTRONICS: 'Electronics',
  FASHION: 'Fashion',
  HOME_LIVING: 'Home and Living',
  BEAUTY: 'Beauty',
  SPORTS: 'Sports and Outdoors',
  VEHICLES: 'Vehicles',
  OTHER: 'Other',
};

const CONDITION_TEXT: Record<string, string> = {
  NEW: 'Brand New',
  LIKE_NEW: 'Like New',
  GREAT: 'Great Condition',
  GOOD: 'Good Condition',
  FAIR: 'Fair Condition',
};

export function formatPriceCentsUsd(priceCents: number): string {
  const dollars = priceCents / 100;
  return Number.isInteger(dollars)
    ? `$${dollars}`
    : `$${dollars.toFixed(2)}`;
}

/**
 * Builds deterministic, normalized text for generating a listing's pgvector embedding.
 */
export function buildListingEmbeddingText(
  listing: ListingEmbeddingInput
): string {
  const categoryLabel = CATEGORY_TEXT[listing.category] ?? listing.category;
  const conditionLabel = CONDITION_TEXT[listing.condition] ?? listing.condition;
  const priceLabel = formatPriceCentsUsd(listing.priceCents);
  const compactDescription = listing.description.trim().slice(0, 1500);

  return [
    `Title: ${listing.title.trim()}`,
    `Category: ${categoryLabel}`,
    `Condition: ${conditionLabel}`,
    `Price: ${priceLabel}`,
    `Description: ${compactDescription}`,
  ].join('\n');
}

/**
 * Converts a validated numeric embedding array to a PostgreSQL pgvector literal "[0.1,0.2,...]".
 */
export function formatVectorLiteral(embedding: readonly number[]): string {
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSIONS}-dimensional embedding, received ${embedding.length}`
    );
  }

  for (let i = 0; i < embedding.length; i++) {
    const val = embedding[i];
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new Error(`Invalid non-finite embedding value at index ${i}`);
    }
  }

  return `[${embedding.join(',')}]`;
}