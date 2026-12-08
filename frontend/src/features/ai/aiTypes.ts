import type {
  ListingCategory,
  ListingCondition,
  ListingStatus,
} from '../listings/listingTypes';

export interface ConciergeHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ConciergeFiltersApplied {
  category?: ListingCategory;
  condition?: ListingCondition;
  minPriceCents?: number;
  maxPriceCents?: number;
  keywords: string[];
}

export interface ConciergeListingSeller {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

export interface ConciergeListingItem {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
  status: ListingStatus;
  reservedUntil: string | null;
  images: string[];
  isFavorited: boolean;
  seller: ConciergeListingSeller;
  createdAt: string;
  updatedAt: string;
}

export interface ConciergeListingsEvent {
  items: ConciergeListingItem[];
  mode: 'semantic' | 'fallback';
  filtersApplied: ConciergeFiltersApplied;
}

export interface ConciergeTokenEvent {
  delta: string;
}

export interface ConciergeDoneEvent {
  finishReason: string;
  latencyMs: number;
  degraded: boolean;
}

export interface ConciergeErrorEvent {
  code: string;
  message: string;
}

export interface ConciergeChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  listings?: ConciergeListingItem[];
  hasReceivedListings?: boolean;
  filtersApplied?: ConciergeFiltersApplied;
  mode?: 'semantic' | 'fallback';
  degraded?: boolean;
  isStreaming?: boolean;
  wasAborted?: boolean;
  errorMessage?: string;
}

export interface AiListingDraft {
  title: string;
  description: string;
  category: ListingCategory;
  condition: ListingCondition;
  suggestedPriceCents: number;
  reasoning: string;
}

export interface GenerateListingDraftRequest {
  imageUrl?: string;
  notes?: string;
}

export interface GenerateListingDraftResponse {
  data: {
    draft: AiListingDraft;
  };
}