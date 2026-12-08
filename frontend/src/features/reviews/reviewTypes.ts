import type { PaginationMeta } from '../listings/listingTypes';

export interface ReviewAuthorSummary {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

export interface ReviewItem {
  id: string;
  orderId: string;
  reviewerId: string;
  targetUserId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: ReviewAuthorSummary;
}

export interface CreateReviewRequest {
  orderId: string;
  rating: number;
  comment?: string;
}

export interface CreateReviewResponse {
  data: {
    review: ReviewItem;
  };
}

export interface UserReviewsResponse {
  data: {
    items: ReviewItem[];
    meta: PaginationMeta;
  };
}