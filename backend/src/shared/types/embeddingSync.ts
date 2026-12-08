import { ListingCategory, ListingCondition } from '@prisma/client';

export interface ListingForEmbeddingSync {
  id: string;
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
}

export interface ListingEmbeddingSync {
  syncListingEmbeddingBestEffort(listing: ListingForEmbeddingSync): Promise<void>;
}