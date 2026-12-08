export type ListingCategory =
  | 'ELECTRONICS'
  | 'FASHION'
  | 'HOME_LIVING'
  | 'BEAUTY'
  | 'SPORTS'
  | 'VEHICLES'
  | 'OTHER';

export type ListingCondition =
  | 'NEW'
  | 'LIKE_NEW'
  | 'GREAT'
  | 'GOOD'
  | 'FAIR';

export type ListingStatus = 'AVAILABLE' | 'RESERVED' | 'SOLD';

export type ListingSort = 'newest' | 'price_asc' | 'price_desc';

export interface ListingSellerSummary {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

export interface ListingSellerDetail extends ListingSellerSummary {
  averageRating: number;
  ratingsCount: number;
}

export interface ListingItem {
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
  seller: ListingSellerSummary;
  createdAt: string;
  updatedAt: string;
}

export interface ListingDetail extends Omit<ListingItem, 'seller'> {
  seller: ListingSellerDetail;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListingsListResponse {
  data: {
    items: ListingItem[];
    meta: PaginationMeta;
  };
}

export interface ListingDetailResponse {
  data: {
    listing: ListingDetail;
  };
}

export interface ListingMutationResponse {
  data: {
    listing: ListingItem;
  };
}

export interface DeleteListingResponse {
  data: {
    deleted: boolean;
    id: string;
  };
}

export interface UploadImageResponse {
  data: {
    url: string;
    publicId: string;
  };
}

export interface ListingsQueryParams {
  q?: string;
  category?: ListingCategory;
  condition?: ListingCondition;
  minPriceCents?: number;
  maxPriceCents?: number;
  status?: ListingStatus;
  sellerId?: string;
  sort?: ListingSort;
  page?: number;
  limit?: number;
}

export interface CreateListingPayload {
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
  images: string[];
}

export interface UpdateListingPayload {
  id: string;
  body: Partial<CreateListingPayload>;
}

export const LISTING_CATEGORIES: readonly ListingCategory[] = [
  'ELECTRONICS',
  'FASHION',
  'HOME_LIVING',
  'BEAUTY',
  'SPORTS',
  'VEHICLES',
  'OTHER',
] as const;

export const LISTING_CONDITIONS: readonly ListingCondition[] = [
  'NEW',
  'LIKE_NEW',
  'GREAT',
  'GOOD',
  'FAIR',
] as const;

export const LISTING_SORTS: readonly ListingSort[] = [
  'newest',
  'price_asc',
  'price_desc',
] as const;

export const CONDITION_LABELS: Record<ListingCondition, string> = {
  NEW: 'Brand new',
  LIKE_NEW: 'Like new',
  GREAT: 'Great condition',
  GOOD: 'Good condition',
  FAIR: 'Fair condition',
};

export const CATEGORY_LABELS: Record<ListingCategory, string> = {
  ELECTRONICS: 'Electronics',
  FASHION: 'Fashion',
  HOME_LIVING: 'Home & Living',
  BEAUTY: 'Beauty',
  SPORTS: 'Sports',
  VEHICLES: 'Vehicles',
  OTHER: 'More',
};

export const SORT_LABELS: Record<ListingSort, string> = {
  newest: 'Newest',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
};

export const STATUS_LABELS: Record<ListingStatus, string> = {
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  SOLD: 'Sold',
};