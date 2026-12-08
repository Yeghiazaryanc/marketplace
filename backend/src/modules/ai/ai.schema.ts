import { ListingCategory, ListingCondition } from '@prisma/client';
import { z } from 'zod';
import { ConciergeExtractedFilters } from './ai.repository';

const ALLOWED_IMAGE_HOST = 'res.cloudinary.com';

/**
 * Strict SSRF guard: permits ONLY clean https://res.cloudinary.com/... URLs
 * without embedded credentials, custom ports, or whitespace.
 */
export function isAllowedCloudinaryImageUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname.toLowerCase() !== ALLOWED_IMAGE_HOST) return false;
    if (parsed.username !== '' || parsed.password !== '') return false;
    if (parsed.port !== '') return false;
    if (!parsed.pathname || parsed.pathname === '/') return false;
    return true;
  } catch {
    return false;
  }
}

export const conciergeHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z
    .string()
    .trim()
    .min(1, 'History message cannot be empty')
    .max(500, 'History message must be at most 500 characters'),
});

export const conciergeRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, 'Query is required')
    .max(500, 'Query must be at most 500 characters'),
  history: z
    .array(conciergeHistoryItemSchema)
    .max(6, 'At most 6 previous messages are allowed')
    .default([]),
});

export const listingDraftRequestSchema = z
  .object({
    imageUrl: z
      .string()
      .trim()
      .url('imageUrl must be a valid URL')
      .refine(
        isAllowedCloudinaryImageUrl,
        'imageUrl must be a valid https://res.cloudinary.com URL'
      )
      .optional(),
    notes: z
      .string()
      .trim()
      .min(1, 'notes cannot be blank if provided')
      .max(500, 'notes must be at most 500 characters')
      .optional(),
  })
  .refine((data) => Boolean(data.imageUrl || data.notes), {
    message: 'At least one of imageUrl or notes is required',
  });

export type ConciergeRequestInput = z.infer<typeof conciergeRequestSchema>;
export type ListingDraftRequestInput = z.infer<typeof listingDraftRequestSchema>;

const CATEGORY_PATTERNS: Array<{ category: ListingCategory; regex: RegExp }> = [
  {
    category: ListingCategory.ELECTRONICS,
    regex:
      /\b(electronics?|phone|smartphone|iphone|android|laptop|macbook|computer|tablet|ipad|headphone|headphones|camera|console|gaming|monitor|tv|speaker|audio|smartwatch|watch)\b/i,
  },
  {
    category: ListingCategory.FASHION,
    regex:
      /\b(fashion|clothing|clothes|jacket|coat|shirt|dress|shoes?|sneakers?|boots?|bag|handbag|backpack|jeans|hoodie|sweater|apparel)\b/i,
  },
  {
    category: ListingCategory.HOME_LIVING,
    regex:
      /\b(home|living|furniture|chair|desk|table|sofa|couch|lamp|kitchen|coffee\s*maker|decor|rug|bed|shelf|bookshelf)\b/i,
  },
  {
    category: ListingCategory.BEAUTY,
    regex:
      /\b(beauty|skincare|makeup|perfume|fragrance|cosmetics?|serum|hair\s*dryer)\b/i,
  },
  {
    category: ListingCategory.SPORTS,
    regex:
      /\b(sports?|fitness|gym|bike|bicycle|dumbbell|weights?|yoga|camping|tent|ski|snowboard|tennis|running|cycling|outdoor)\b/i,
  },
  {
    category: ListingCategory.VEHICLES,
    regex:
      /\b(vehicles?|car|scooter|motorcycle|moped|ebike|e-bike|auto\s*parts?|tires?)\b/i,
  },
];

const CONDITION_PATTERNS: Array<{ condition: ListingCondition; regex: RegExp }> = [
  {
    condition: ListingCondition.LIKE_NEW,
    regex: /\b(like[\s-]+new|mint\s+condition|barely\s+used|almost\s+new)\b/i,
  },
  {
    condition: ListingCondition.NEW,
    regex: /\b(brand[\s-]+new|sealed|unopened|new\s+in\s+box)\b/i,
  },
  {
    condition: ListingCondition.GREAT,
    regex: /\b(great\s+condition|excellent\s+condition)\b/i,
  },
  {
    condition: ListingCondition.GOOD,
    regex: /\b(good\s+condition|gently\s+used)\b/i,
  },
  {
    condition: ListingCondition.FAIR,
    regex: /\b(fair\s+condition|well[\s-]+used|budget\s+wear)\b/i,
  },
];

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'any',
  'are',
  'around',
  'at',
  'below',
  'between',
  'buy',
  'can',
  'cheap',
  'condition',
  'dollars',
  'find',
  'for',
  'from',
  'get',
  'good',
  'great',
  'have',
  'help',
  'i',
  'in',
  'is',
  'item',
  'items',
  'less',
  'like',
  'looking',
  'max',
  'me',
  'min',
  'more',
  'need',
  'new',
  'of',
  'on',
  'or',
  'over',
  'please',
  'price',
  'priced',
  'product',
  'products',
  'recommend',
  'search',
  'show',
  'some',
  'something',
  'than',
  'that',
  'the',
  'to',
  'under',
  'up',
  'usd',
  'want',
  'with',
  'you',
]);

function parseDollarsToCents(raw: string): number | undefined {
  const normalized = raw.replace(/,/g, '').trim();
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return undefined;
  const cents = Math.round(value * 100);
  if (!Number.isSafeInteger(cents) || cents > 100_000_000) return undefined;
  return cents;
}

/**
 * Deterministic natural-language filter extractor for Hybrid RAG SQL hard filters.
 * Supports price ranges ("between $50 and $200", "$50-$200", "under $300", "over $100"),
 * categories, conditions, and normalized search keywords.
 */
export function parseConciergeQueryFilters(
  query: string
): ConciergeExtractedFilters {
  let minPriceCents: number | undefined;
  let maxPriceCents: number | undefined;
  let category: ListingCategory | undefined;
  let condition: ListingCondition | undefined;

  // 1. Price range: "between $50 and $200" or "from $50 to $200" or "$50 - $200"
  const betweenMatch = query.match(
    /(?:between|from)\s+\$?\s*(\d[\d,]*(?:\.\d{1,2})?)\s+(?:and|to|-)\s+\$?\s*(\d[\d,]*(?:\.\d{1,2})?)/i
  );
  const dashRangeMatch = query.match(
    /\$\s*(\d[\d,]*(?:\.\d{1,2})?)\s*[-–]\s*\$?\s*(\d[\d,]*(?:\.\d{1,2})?)/i
  );

  const rangeMatch = betweenMatch ?? dashRangeMatch;
  if (rangeMatch && rangeMatch[1] && rangeMatch[2]) {
    const a = parseDollarsToCents(rangeMatch[1]);
    const b = parseDollarsToCents(rangeMatch[2]);
    if (a !== undefined && b !== undefined) {
      minPriceCents = Math.min(a, b);
      maxPriceCents = Math.max(a, b);
    }
  } else {
    // Upper bound: "under $300", "below $250", "less than $100", "up to $500", "max $400"
    const maxMatch = query.match(
      /(?:under|below|less\s+than|up\s+to|max(?:imum)?|at\s+most|<=?)\s+\$?\s*(\d[\d,]*(?:\.\d{1,2})?)/i
    );
    if (maxMatch && maxMatch[1]) {
      maxPriceCents = parseDollarsToCents(maxMatch[1]);
    }

    // Lower bound: "over $100", "above $50", "more than $75", "at least $40", "min $60"
    const minMatch = query.match(
      /(?:over|above|more\s+than|at\s+least|min(?:imum)?|>=?)\s+\$?\s*(\d[\d,]*(?:\.\d{1,2})?)/i
    );
    if (minMatch && minMatch[1]) {
      minPriceCents = parseDollarsToCents(minMatch[1]);
    }
  }

  // 2. Category detection
  for (const entry of CATEGORY_PATTERNS) {
    if (entry.regex.test(query)) {
      category = entry.category;
      break;
    }
  }

  // 3. Condition detection
  for (const entry of CONDITION_PATTERNS) {
    if (entry.regex.test(query)) {
      condition = entry.condition;
      break;
    }
  }

  // 4. Keywords extraction (strip prices & stop words)
  const withoutPrices = query
    .replace(
      /(?:between|from)\s+\$?\s*\d[\d,]*(?:\.\d{1,2})?\s+(?:and|to|-)\s+\$?\s*\d[\d,]*(?:\.\d{1,2})?/gi,
      ' '
    )
    .replace(
      /(?:under|below|less\s+than|up\s+to|max(?:imum)?|at\s+most|over|above|more\s+than|at\s+least|min(?:imum)?|<=?|>=?)\s+\$?\s*\d[\d,]*(?:\.\d{1,2})?/gi,
      ' '
    )
    .replace(/\$\s*\d[\d,]*(?:\.\d{1,2})?/g, ' ');

  const rawTokens = withoutPrices
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t) && !STOP_WORDS.has(t));

  const keywords = Array.from(new Set(rawTokens)).slice(0, 6);

  return {
    ...(category ? { category } : {}),
    ...(condition ? { condition } : {}),
    ...(minPriceCents !== undefined ? { minPriceCents } : {}),
    ...(maxPriceCents !== undefined ? { maxPriceCents } : {}),
    keywords,
  };
}