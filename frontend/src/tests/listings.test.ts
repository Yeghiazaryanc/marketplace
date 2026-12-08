import { describe, expect, it } from 'vitest';
import {
  buildDiscoverSearchParams,
  centsToDollarsInput,
  countActiveDiscoverFilters,
  discoverFiltersToApiQuery,
  dollarsToCents,
  evaluateEditListingAccess,
  MAX_IMAGE_SIZE_BYTES,
  parseDiscoverSearchParams,
  validateImageFile,
} from '../features/listings/listingUtils';

describe('Price dollars <-> cents conversion', () => {
  it('converts valid dollar strings to exact integer cents without float drift', () => {
    expect(dollarsToCents('19.99')).toBe(1999);
    expect(dollarsToCents('499')).toBe(49900);
    expect(dollarsToCents('0.10')).toBe(10);
    expect(dollarsToCents('0')).toBe(0);
    expect(dollarsToCents('100.5')).toBe(10050);
  });

  it('rejects invalid dollar strings', () => {
    expect(dollarsToCents('')).toBeNull();
    expect(dollarsToCents('-10')).toBeNull();
    expect(dollarsToCents('12.999')).toBeNull();
    expect(dollarsToCents('abc')).toBeNull();
  });

  it('converts integer cents back to clean dollar input strings', () => {
    expect(centsToDollarsInput(49900)).toBe('499');
    expect(centsToDollarsInput(49950)).toBe('499.50');
    expect(centsToDollarsInput(1999)).toBe('19.99');
    expect(centsToDollarsInput(0)).toBe('0');
  });
});

describe('Discover URL query parsing & serialization', () => {
  it('parses valid URLSearchParams and ignores malformed values safely', () => {
    const params = new URLSearchParams(
      'q=bike&category=SPORTS&condition=GREAT&minPrice=100&maxPrice=350.50&sort=price_asc&page=2'
    );
    const parsed = parseDiscoverSearchParams(params);

    expect(parsed).toEqual({
      q: 'bike',
      category: 'SPORTS',
      condition: 'GREAT',
      minPrice: '100',
      maxPrice: '350.50',
      sort: 'price_asc',
      page: 2,
    });

    expect(countActiveDiscoverFilters(parsed)).toBe(5);
    expect(discoverFiltersToApiQuery(parsed, 12)).toEqual({
      q: 'bike',
      category: 'SPORTS',
      condition: 'GREAT',
      minPriceCents: 10000,
      maxPriceCents: 35050,
      sort: 'price_asc',
      page: 2,
      limit: 12,
    });
  });

  it('falls back to safe defaults when URL params are invalid', () => {
    const params = new URLSearchParams(
      'category=INVALID_CAT&condition=BROKEN&minPrice=-50&sort=unknown&page=0'
    );
    const parsed = parseDiscoverSearchParams(params);

    expect(parsed).toEqual({
      q: '',
      category: '',
      condition: '',
      minPrice: '',
      maxPrice: '',
      sort: 'newest',
      page: 1,
    });
  });

  it('serializes only non-default filters cleanly to URLSearchParams', () => {
    const serialized = buildDiscoverSearchParams({
      q: 'laptop',
      category: 'ELECTRONICS',
      condition: '',
      minPrice: '200',
      maxPrice: '',
      sort: 'newest',
      page: 1,
    });

    expect(serialized.toString()).toBe('q=laptop&category=ELECTRONICS&minPrice=200');
  });
});

describe('Image file pre-validation', () => {
  it('accepts valid JPEG, PNG, and WebP files within 5MB', () => {
    expect(
      validateImageFile({
        type: 'image/jpeg',
        size: 1024 * 500,
        name: 'photo.jpg',
      })
    ).toEqual({ valid: true });

    expect(
      validateImageFile({
        type: 'image/webp',
        size: MAX_IMAGE_SIZE_BYTES,
        name: 'exact.webp',
      })
    ).toEqual({ valid: true });
  });

  it('rejects unsupported MIME types and oversized files', () => {
    const badType = validateImageFile({
      type: 'application/pdf',
      size: 1024,
      name: 'doc.pdf',
    });
    expect(badType.valid).toBe(false);

    const tooLarge = validateImageFile({
      type: 'image/png',
      size: MAX_IMAGE_SIZE_BYTES + 1,
      name: 'huge.png',
    });
    expect(tooLarge.valid).toBe(false);
  });
});

describe('Edit listing ownership & status guard', () => {
  const sellerId = '11111111-1111-4111-8111-111111111101';
  const otherUserId = '11111111-1111-4111-8111-111111111102';

  it('allows owner to edit AVAILABLE listings', () => {
    expect(
      evaluateEditListingAccess(
        { sellerId, status: 'AVAILABLE' },
        sellerId
      )
    ).toEqual({ allowed: true });
  });

  it('blocks non-owners with FORBIDDEN_NOT_OWNER', () => {
    const res = evaluateEditListingAccess(
      { sellerId, status: 'AVAILABLE' },
      otherUserId
    );
    expect(res.allowed).toBe(false);
    if (!res.allowed) {
      expect(res.reason).toBe('FORBIDDEN_NOT_OWNER');
    }
  });

  it('blocks owner when listing is RESERVED or SOLD with CONFLICT_LOCKED_STATUS', () => {
    const reservedRes = evaluateEditListingAccess(
      { sellerId, status: 'RESERVED' },
      sellerId
    );
    expect(reservedRes.allowed).toBe(false);
    if (!reservedRes.allowed) {
      expect(reservedRes.reason).toBe('CONFLICT_LOCKED_STATUS');
    }

    const soldRes = evaluateEditListingAccess(
      { sellerId, status: 'SOLD' },
      sellerId
    );
    expect(soldRes.allowed).toBe(false);
    if (!soldRes.allowed) {
      expect(soldRes.reason).toBe('CONFLICT_LOCKED_STATUS');
    }
  });
});