import {
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  LISTING_SORTS,
  type ListingCategory,
  type ListingCondition,
  type ListingSort,
  type ListingStatus,
  type ListingsQueryParams,
} from './listingTypes';

export const MAX_LISTING_IMAGES = 5;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_PRICE_CENTS = 100_000_000;

export const ALLOWED_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

/**
 * Safely converts a dollar string (e.g. "19.99") to integer cents (1999)
 * without floating-point drift. Returns null if invalid.
 */
export function dollarsToCents(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;

  const cents = Math.round(parsed * 100);
  if (!Number.isSafeInteger(cents) || cents > MAX_PRICE_CENTS) return null;
  return cents;
}

/**
 * Formats integer cents back into a clean dollar input string for Edit forms.
 * Examples: 49900 -> "499", 49950 -> "499.50", 1999 -> "19.99"
 */
export function centsToDollarsInput(cents: number): string {
  if (!Number.isFinite(cents) || cents < 0) return '';
  const rounded = Math.round(cents);
  if (rounded % 100 === 0) {
    return String(rounded / 100);
  }
  return (rounded / 100).toFixed(2);
}

export interface DiscoverFilterState {
  q: string;
  category: ListingCategory | '';
  condition: ListingCondition | '';
  minPrice: string;
  maxPrice: string;
  sort: ListingSort;
  page: number;
}

export const DEFAULT_DISCOVER_FILTERS: DiscoverFilterState = {
  q: '',
  category: '',
  condition: '',
  minPrice: '',
  maxPrice: '',
  sort: 'newest',
  page: 1,
};

function isListingCategory(value: string): value is ListingCategory {
  return (LISTING_CATEGORIES as readonly string[]).includes(value);
}

function isListingCondition(value: string): value is ListingCondition {
  return (LISTING_CONDITIONS as readonly string[]).includes(value);
}

function isListingSort(value: string): value is ListingSort {
  return (LISTING_SORTS as readonly string[]).includes(value);
}

export function parseDiscoverSearchParams(
  params: URLSearchParams
): DiscoverFilterState {
  const q = params.get('q')?.trim() ?? '';

  const rawCategory = params.get('category')?.trim().toUpperCase() ?? '';
  const category: ListingCategory | '' = isListingCategory(rawCategory)
    ? rawCategory
    : '';

  const rawCondition = params.get('condition')?.trim().toUpperCase() ?? '';
  const condition: ListingCondition | '' = isListingCondition(rawCondition)
    ? rawCondition
    : '';

  const rawMinPrice = params.get('minPrice')?.trim() ?? '';
  const minPrice = dollarsToCents(rawMinPrice) !== null ? rawMinPrice : '';

  const rawMaxPrice = params.get('maxPrice')?.trim() ?? '';
  const maxPrice = dollarsToCents(rawMaxPrice) !== null ? rawMaxPrice : '';

  const rawSort = params.get('sort')?.trim() ?? '';
  const sort: ListingSort = isListingSort(rawSort) ? rawSort : 'newest';

  const rawPage = Number(params.get('page'));
  const page =
    Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 10_000
      ? rawPage
      : 1;

  return {
    q,
    category,
    condition,
    minPrice,
    maxPrice,
    sort,
    page,
  };
}

export function buildDiscoverSearchParams(
  filters: DiscoverFilterState
): URLSearchParams {
  const params = new URLSearchParams();

  const trimmedQ = filters.q.trim();
  if (trimmedQ) params.set('q', trimmedQ);
  if (filters.category) params.set('category', filters.category);
  if (filters.condition) params.set('condition', filters.condition);
  if (filters.minPrice.trim() && dollarsToCents(filters.minPrice) !== null) {
    params.set('minPrice', filters.minPrice.trim());
  }
  if (filters.maxPrice.trim() && dollarsToCents(filters.maxPrice) !== null) {
    params.set('maxPrice', filters.maxPrice.trim());
  }
  if (filters.sort !== 'newest') params.set('sort', filters.sort);
  if (filters.page > 1) params.set('page', String(filters.page));

  return params;
}

export function discoverFiltersToApiQuery(
  filters: DiscoverFilterState,
  limit = 12
): ListingsQueryParams {
  const minPriceCents = dollarsToCents(filters.minPrice);
  const maxPriceCents = dollarsToCents(filters.maxPrice);

  return {
    ...(filters.q.trim() ? { q: filters.q.trim() } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.condition ? { condition: filters.condition } : {}),
    ...(minPriceCents !== null ? { minPriceCents } : {}),
    ...(maxPriceCents !== null ? { maxPriceCents } : {}),
    sort: filters.sort,
    page: filters.page,
    limit,
  };
}

export function countActiveDiscoverFilters(filters: DiscoverFilterState): number {
  let count = 0;
  if (filters.q.trim()) count += 1;
  if (filters.category) count += 1;
  if (filters.condition) count += 1;
  if (filters.minPrice.trim() && dollarsToCents(filters.minPrice) !== null) {
    count += 1;
  }
  if (filters.maxPrice.trim() && dollarsToCents(filters.maxPrice) !== null) {
    count += 1;
  }
  return count;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): FileValidationResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      error: `${file.name ?? 'File'}: only JPEG, PNG, and WebP images are allowed.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: `${file.name ?? 'File'}: file cannot be empty.`,
    };
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      error: `${file.name ?? 'File'}: image exceeds the 5MB limit.`,
    };
  }

  return { valid: true };
}

export type EditAccessResult =
  | { allowed: true }
  | { allowed: false; reason: 'FORBIDDEN_NOT_OWNER'; message: string }
  | {
      allowed: false;
      reason: 'CONFLICT_LOCKED_STATUS';
      status: ListingStatus;
      message: string;
    };

export function evaluateEditListingAccess(
  listing: { sellerId: string; status: ListingStatus },
  currentUserId: string | null | undefined
): EditAccessResult {
  if (!currentUserId || listing.sellerId !== currentUserId) {
    return {
      allowed: false,
      reason: 'FORBIDDEN_NOT_OWNER',
      message: 'You do not have permission to edit this listing.',
    };
  }

  if (listing.status !== 'AVAILABLE') {
    return {
      allowed: false,
      reason: 'CONFLICT_LOCKED_STATUS',
      status: listing.status,
      message:
        listing.status === 'RESERVED'
          ? 'This listing is currently reserved by a buyer and cannot be edited.'
          : 'This listing has already been sold and cannot be edited.',
    };
  }

  return { allowed: true };
}

export function formatRelativeDate(isoDate: string): string {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) return '';

  const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));
}