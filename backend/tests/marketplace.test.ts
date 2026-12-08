import {
  DemoRole,
  Listing,
  ListingCategory,
  ListingCondition,
  ListingStatus,
  PrismaClient,
  User,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { ImageStorageProvider } from '../src/infrastructure/cloudinary/cloudinary.service';
import { prisma as realPrisma } from '../src/infrastructure/db/prisma';
import { favoritesRepository } from '../src/modules/favorites/favorites.repository';
import { listingsRepository } from '../src/modules/listings/listings.repository';
import { uploadsController } from '../src/modules/uploads/uploads.controller';
import { usersRepository } from '../src/modules/users/users.repository';
import { signAccessToken } from '../src/shared/utils/jwt';

interface StoredFavorite {
  id: string;
  userId: string;
  listingId: string;
  createdAt: Date;
}

interface StoredReview {
  id: string;
  orderId: string;
  reviewerId: string;
  targetUserId: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

const USER_IDS = {
  seller: '11111111-1111-4111-8111-111111111101',
  buyer: '11111111-1111-4111-8111-111111111102',
  demoSeller: '11111111-1111-4111-8111-111111111103',
};

const LISTING_IDS = {
  bike: '22222222-2222-4222-8222-222222222201',
  laptop: '22222222-2222-4222-8222-222222222202',
  soldCamera: '22222222-2222-4222-8222-222222222203',
  reservedWatch: '22222222-2222-4222-8222-222222222204',
  missing: '22222222-2222-4222-8222-222222222299',
};

function createMarketplaceStub() {
  let seq = 10;

  const users: User[] = [
    {
      id: USER_IDS.seller,
      email: 'seller@example.com',
      username: 'seller_one',
      passwordHash: bcrypt.hashSync('OldPassword1!', 10),
      firstName: 'Aram',
      lastName: 'Sargsyan',
      bio: 'Verified seller',
      avatarUrl: null,
      isDemo: false,
      demoRole: null,
      tokenVersion: 0,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    {
      id: USER_IDS.buyer,
      email: 'buyer@example.com',
      username: 'buyer_one',
      passwordHash: bcrypt.hashSync('BuyerPass1!', 10),
      firstName: 'Ani',
      lastName: 'Hakobyan',
      bio: 'Buyer bio',
      avatarUrl: null,
      isDemo: false,
      demoRole: null,
      tokenVersion: 0,
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    },
    {
      id: USER_IDS.demoSeller,
      email: 'alex.morgan@swaply.demo',
      username: 'alexmorgan',
      passwordHash: bcrypt.hashSync('SwaplyDemo1!', 10),
      firstName: 'Alex',
      lastName: 'Morgan',
      bio: 'Demo seller account',
      avatarUrl: null,
      isDemo: true,
      demoRole: DemoRole.SELLER,
      tokenVersion: 0,
      createdAt: new Date('2026-01-03T00:00:00.000Z'),
      updatedAt: new Date('2026-01-03T00:00:00.000Z'),
    },
  ];

  const listings: Listing[] = [
    {
      id: LISTING_IDS.bike,
      sellerId: USER_IDS.seller,
      title: 'Lightweight City Bike',
      description: 'Fast aluminum commuter bike for urban roads',
      priceCents: 25000,
      category: ListingCategory.SPORTS,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      reservedUntil: null,
      reservedById: null,
      images: ['https://res.cloudinary.com/demo/image/upload/bike.jpg'],
      createdAt: new Date('2026-02-01T10:00:00.000Z'),
      updatedAt: new Date('2026-02-01T10:00:00.000Z'),
    },
    {
      id: LISTING_IDS.laptop,
      sellerId: USER_IDS.seller,
      title: 'Ultrabook 14 Laptop',
      description: 'Clean laptop with 16GB RAM and 512GB SSD',
      priceCents: 79900,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      reservedUntil: null,
      reservedById: null,
      images: ['https://res.cloudinary.com/demo/image/upload/laptop.jpg'],
      createdAt: new Date('2026-02-05T10:00:00.000Z'),
      updatedAt: new Date('2026-02-05T10:00:00.000Z'),
    },
    {
      id: LISTING_IDS.soldCamera,
      sellerId: USER_IDS.seller,
      title: 'Vintage Film Camera',
      description: 'Already sold 35mm camera',
      priceCents: 18000,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.GOOD,
      status: ListingStatus.SOLD,
      reservedUntil: null,
      reservedById: null,
      images: ['https://res.cloudinary.com/demo/image/upload/cam.jpg'],
      createdAt: new Date('2026-02-03T10:00:00.000Z'),
      updatedAt: new Date('2026-02-03T10:00:00.000Z'),
    },
    {
      id: LISTING_IDS.reservedWatch,
      sellerId: USER_IDS.seller,
      title: 'Minimalist Steel Watch',
      description: 'Currently reserved by a buyer',
      priceCents: 15000,
      category: ListingCategory.FASHION,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.RESERVED,
      reservedUntil: new Date('2026-12-31T00:00:00.000Z'),
      reservedById: USER_IDS.buyer,
      images: ['https://res.cloudinary.com/demo/image/upload/watch.jpg'],
      createdAt: new Date('2026-02-04T10:00:00.000Z'),
      updatedAt: new Date('2026-02-04T10:00:00.000Z'),
    },
  ];

  const favorites: StoredFavorite[] = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      userId: USER_IDS.buyer,
      listingId: LISTING_IDS.bike,
      createdAt: new Date('2026-02-06T00:00:00.000Z'),
    },
  ];

  const reviews: StoredReview[] = [
    {
      id: '44444444-4444-4444-8444-444444444401',
      orderId: '55555555-5555-4555-8555-555555555501',
      reviewerId: USER_IDS.buyer,
      targetUserId: USER_IDS.seller,
      rating: 5,
      comment: 'Great seller!',
      createdAt: new Date('2026-02-07T00:00:00.000Z'),
    },
  ];

  const attachSeller = (listing: Listing) => {
    const seller = users.find((u) => u.id === listing.sellerId)!;
    return {
      ...listing,
      seller: {
        id: seller.id,
        username: seller.username,
        firstName: seller.firstName,
        lastName: seller.lastName,
        avatarUrl: seller.avatarUrl,
      },
    };
  };

 const matchesWhere = (
    item: Listing,
    where?: Record<string, unknown>
  ): boolean => {
    if (!where) return true;

    if (Array.isArray(where.AND)) {
      const andClauses = where.AND as Array<Record<string, unknown>>;
      if (!andClauses.every((clause) => matchesWhere(item, clause))) {
        return false;
      }
    }

    if (Array.isArray(where.OR)) {
      const orClauses = where.OR as Array<Record<string, unknown>>;
      if (!orClauses.some((clause) => matchesWhere(item, clause))) {
        return false;
      }
    }

    if (where.status && item.status !== where.status) return false;
    if (where.category && item.category !== where.category) return false;
    if (where.condition && item.condition !== where.condition) return false;
    if (where.sellerId && item.sellerId !== where.sellerId) return false;

    const priceFilter = where.priceCents as
      | { gte?: number; lte?: number }
      | undefined;
    if (priceFilter?.gte !== undefined && item.priceCents < priceFilter.gte) {
      return false;
    }
    if (priceFilter?.lte !== undefined && item.priceCents > priceFilter.lte) {
      return false;
    }

    const reservedFilter = where.reservedUntil as
      | { lte?: Date; gt?: Date }
      | undefined;
    if (reservedFilter) {
      if (!item.reservedUntil) return false;
      if (
        reservedFilter.lte &&
        item.reservedUntil.getTime() > reservedFilter.lte.getTime()
      ) {
        return false;
      }
      if (
        reservedFilter.gt &&
        item.reservedUntil.getTime() <= reservedFilter.gt.getTime()
      ) {
        return false;
      }
    }

    const titleFilter = where.title as { contains?: string } | undefined;
    if (titleFilter?.contains) {
      if (
        !item.title.toLowerCase().includes(titleFilter.contains.toLowerCase())
      ) {
        return false;
      }
    }

    const descFilter = where.description as { contains?: string } | undefined;
    if (descFilter?.contains) {
      if (
        !item.description
          .toLowerCase()
          .includes(descFilter.contains.toLowerCase())
      ) {
        return false;
      }
    }

    return true;
  };

  const filterListings = (where?: Record<string, unknown>): Listing[] => {
    return listings.filter((item) => matchesWhere(item, where));
  };

  const stub = {
    user: {
      findUnique: async ({
        where,
        select,
      }: {
        where: { id?: string; username?: string };
        select?: Record<string, boolean>;
      }) => {
        const user =
          (where.id ? users.find((u) => u.id === where.id) : undefined) ??
          (where.username ? users.find((u) => u.username === where.username) : undefined) ??
          null;
        if (!user) return null;
        if (!select) return user;
        const picked: Record<string, unknown> = {};
        for (const key of Object.keys(select)) {
          if (select[key]) {
            picked[key] = user[key as keyof User];
          }
        }
        return picked;
      },
      findFirst: async ({
        where,
      }: {
        where: { username?: string; NOT?: { id: string } };
      }) => {
        return (
          users.find(
            (u) =>
              u.username === where.username &&
              (!where.NOT?.id || u.id !== where.NOT.id)
          ) ?? null
        );
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const found = users.find((u) => u.id === where.id);
        if (!found) throw new Error('User not found');
        if (typeof data.firstName === 'string') found.firstName = data.firstName;
        if (typeof data.lastName === 'string') found.lastName = data.lastName;
        if (typeof data.username === 'string') found.username = data.username;
        if (typeof data.bio === 'string') found.bio = data.bio;
        if (data.avatarUrl !== undefined) found.avatarUrl = data.avatarUrl as string | null;
        if (typeof data.passwordHash === 'string') found.passwordHash = data.passwordHash;
        const tv = data.tokenVersion as { increment?: number } | undefined;
        if (tv?.increment) found.tokenVersion += tv.increment;
        found.updatedAt = new Date();
        return found;
      },
    },
    listing: {
      findMany: async ({
        where,
        orderBy,
        skip = 0,
        take = 50,
      }: {
        where?: Record<string, unknown>;
        orderBy?: { priceCents?: 'asc' | 'desc'; createdAt?: 'asc' | 'desc' };
        skip?: number;
        take?: number;
      }) => {
        const filtered = filterListings(where);
        if (orderBy?.priceCents === 'asc') {
          filtered.sort((a, b) => a.priceCents - b.priceCents);
        } else if (orderBy?.priceCents === 'desc') {
          filtered.sort((a, b) => b.priceCents - a.priceCents);
        } else {
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        }
        return filtered.slice(skip, skip + take).map(attachSeller);
      },
      count: async ({ where }: { where?: Record<string, unknown> }) => {
        return filterListings(where).length;
      },
      findUnique: async ({
        where,
        select,
      }: {
        where: { id: string };
        select?: Record<string, unknown>;
      }) => {
        const found = listings.find((l) => l.id === where.id) ?? null;
        if (!found) return null;
        if (select && 'seller' in select) {
          return attachSeller(found);
        }
        return found;
      },
      create: async ({ data }: { data: Omit<Listing, 'id' | 'reservedUntil' | 'reservedById' | 'createdAt' | 'updatedAt'> }) => {
        const now = new Date();
        const created: Listing = {
          ...data,
          id: `22222222-2222-4222-8222-${String(seq++).padStart(12, '0')}`,
          reservedUntil: null,
          reservedById: null,
          createdAt: now,
          updatedAt: now,
        };
        listings.push(created);
        return attachSeller(created);
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Listing>;
      }) => {
        const found = listings.find((l) => l.id === where.id);
        if (!found) throw new Error('Listing not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return attachSeller(found);
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = listings.findIndex((l) => l.id === where.id);
        if (idx >= 0) listings.splice(idx, 1);
      },
    },
    favorite: {
      findMany: async ({
        where,
        skip = 0,
        take = 50,
      }: {
        where: { userId: string; listingId?: { in: string[] } };
        skip?: number;
        take?: number;
      }) => {
        const matching = favorites
          .filter(
            (f) =>
              f.userId === where.userId &&
              (!where.listingId?.in || where.listingId.in.includes(f.listingId))
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take);

        return matching.map((fav) => {
          const listing = listings.find((l) => l.id === fav.listingId)!;
          return {
            id: fav.id,
            listingId: fav.listingId,
            createdAt: fav.createdAt,
            listing: attachSeller(listing),
          };
        });
      },
      count: async ({ where }: { where: { userId: string } }) => {
        return favorites.filter((f) => f.userId === where.userId).length;
      },
      upsert: async ({
        where,
      }: {
        where: { userId_listingId: { userId: string; listingId: string } };
      }) => {
        const { userId, listingId } = where.userId_listingId;
        const existing = favorites.find(
          (f) => f.userId === userId && f.listingId === listingId
        );
        if (existing) return existing;
        const created: StoredFavorite = {
          id: `33333333-3333-4333-8333-${String(seq++).padStart(12, '0')}`,
          userId,
          listingId,
          createdAt: new Date(),
        };
        favorites.push(created);
        return created;
      },
      deleteMany: async ({
        where,
      }: {
        where: { userId: string; listingId: string };
      }) => {
        let count = 0;
        for (let i = favorites.length - 1; i >= 0; i--) {
          const item = favorites[i];
          if (item && item.userId === where.userId && item.listingId === where.listingId) {
            favorites.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },
    review: {
      aggregate: async ({ where }: { where: { targetUserId: string } }) => {
        const matching = reviews.filter((r) => r.targetUserId === where.targetUserId);
        const avg =
          matching.length > 0
            ? matching.reduce((acc, r) => acc + r.rating, 0) / matching.length
            : null;
        return {
          _avg: { rating: avg },
          _count: { rating: matching.length },
        };
      },
      findMany: async ({ where }: { where: { targetUserId: string } }) => {
        return reviews
          .filter((r) => r.targetUserId === where.targetUserId)
          .map((r) => {
            const reviewer = users.find((u) => u.id === r.reviewerId)!;
            return {
              id: r.id,
              rating: r.rating,
              comment: r.comment,
              createdAt: r.createdAt,
              reviewer: {
                id: reviewer.id,
                username: reviewer.username,
                firstName: reviewer.firstName,
                lastName: reviewer.lastName,
                avatarUrl: reviewer.avatarUrl,
              },
            };
          });
      },
    },
  };

  return {
    db: stub as unknown as PrismaClient,
    users,
    listings,
    favorites,
  };
}

describe('Core Marketplace Modules (Listings, Favorites, Users, Uploads)', () => {
  let app: ReturnType<typeof createApp>;
  let sellerToken: string;
  let buyerToken: string;
  let demoSellerToken: string;
  let mockUploadFn: ReturnType<typeof vi.fn>;
  let state: ReturnType<typeof createMarketplaceStub>;

  beforeEach(() => {
    state = createMarketplaceStub();
    usersRepository.setDb(state.db);
    listingsRepository.setDb(state.db);
    favoritesRepository.setDb(state.db);
    realPrisma.user.findUnique = state.db.user.findUnique;

    mockUploadFn = vi.fn().mockResolvedValue({
      url: 'https://res.cloudinary.com/swaply/image/upload/v1/swaply/listings/mock.png',
      publicId: 'swaply/listings/mock',
    });

    const mockStorage: ImageStorageProvider = {
      uploadImage: mockUploadFn,
      deleteImage: vi.fn().mockResolvedValue(undefined),
    };
    uploadsController.setStorageProvider(mockStorage);

    sellerToken = signAccessToken(USER_IDS.seller, 0);
    buyerToken = signAccessToken(USER_IDS.buyer, 0);
    demoSellerToken = signAccessToken(USER_IDS.demoSeller, 0);

    app = createApp();
  });

  describe('Listings CRUD, Filtering, Pagination & Security', () => {
    it('filters listings by query, price range, sort and computes isFavorited for authenticated viewers', async () => {
      const res = await request(app)
        .get('/api/v1/listings?q=bike&minPriceCents=10000&maxPriceCents=30000&sort=price_asc')
        .set('Authorization', `Bearer ${buyerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].id).toBe(LISTING_IDS.bike);
      expect(res.body.data.items[0].isFavorited).toBe(true);
      expect(res.body.data.meta).toEqual({
        page: 1,
        limit: 12,
        total: 1,
        totalPages: 1,
      });
    });

    it('rejects limit > 50 to protect against DB pagination DoS', async () => {
      const res = await request(app).get('/api/v1/listings?limit=51');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('creates a listing with server-enforced AVAILABLE status even if status is sent in body', async () => {
      const res = await request(app)
        .post('/api/v1/listings')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({
          title: 'Mechanical Keyboard',
          description: 'Custom hot-swappable aluminum keyboard in great shape',
          priceCents: 14500,
          category: 'ELECTRONICS',
          condition: 'LIKE_NEW',
          status: 'SOLD',
          images: ['https://res.cloudinary.com/demo/image/upload/kb.jpg'],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.listing.status).toBe('AVAILABLE');
      expect(res.body.data.listing.sellerId).toBe(USER_IDS.seller);
    });

    it('enforces IDOR protection (403) when non-owner tries to edit or delete a listing', async () => {
      const patchRes = await request(app)
        .patch(`/api/v1/listings/${LISTING_IDS.bike}`)
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ title: 'Hacked Title' });
      expect(patchRes.status).toBe(403);

      const deleteRes = await request(app)
        .delete(`/api/v1/listings/${LISTING_IDS.bike}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(deleteRes.status).toBe(403);
    });

    it('returns 409 Conflict when owner tries to edit or delete SOLD or RESERVED listings', async () => {
      const editSold = await request(app)
        .patch(`/api/v1/listings/${LISTING_IDS.soldCamera}`)
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ priceCents: 99900 });
      expect(editSold.status).toBe(409);

      const deleteReserved = await request(app)
        .delete(`/api/v1/listings/${LISTING_IDS.reservedWatch}`)
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(deleteReserved.status).toBe(409);
    });
  });

  describe('Favorites Idempotency', () => {
    it('supports idempotent POST and DELETE favorites and returns 404 for unknown listings', async () => {
      const firstAdd = await request(app)
        .post(`/api/v1/favorites/${LISTING_IDS.laptop}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(firstAdd.status).toBe(200);
      expect(firstAdd.body.data.isFavorited).toBe(true);

      // Repeating POST must remain idempotent
      const secondAdd = await request(app)
        .post(`/api/v1/favorites/${LISTING_IDS.laptop}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(secondAdd.status).toBe(200);

      const missingAdd = await request(app)
        .post(`/api/v1/favorites/${LISTING_IDS.missing}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(missingAdd.status).toBe(404);

      const firstDel = await request(app)
        .delete(`/api/v1/favorites/${LISTING_IDS.laptop}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(firstDel.status).toBe(200);

      // Repeating DELETE must remain idempotent
      const secondDel = await request(app)
        .delete(`/api/v1/favorites/${LISTING_IDS.laptop}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(secondDel.status).toBe(200);
    });
  });

  describe('Users Profile, Password Change & Demo Account Guard', () => {
    it('returns public profile with calculated stats and strips private fields', async () => {
      const res = await request(app).get('/api/v1/users/seller_one');
      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBeUndefined();
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.stats).toEqual({
        listingsCount: 4,
        soldCount: 1,
        averageRating: 5,
        ratingsCount: 1,
      });
    });

    it('updates user profile and blocks duplicate username with 409', async () => {
      const conflictRes = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ username: 'buyer_one' });
      expect(conflictRes.status).toBe(409);

      const okRes = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ bio: 'Updated seller bio' });
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.user.bio).toBe('Updated seller bio');
    });

    it('blocks Demo account password and email modification with 403 Forbidden', async () => {
      const demoPassRes = await request(app)
        .patch('/api/v1/users/me/password')
        .set('Authorization', `Bearer ${demoSellerToken}`)
        .send({
          currentPassword: 'SwaplyDemo1!',
          newPassword: 'HackedPassword1!',
        });
      expect(demoPassRes.status).toBe(403);
      expect(demoPassRes.body.error.message).toBe(
        'Demo account credentials cannot be modified'
      );

      const demoEmailRes = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', `Bearer ${demoSellerToken}`)
        .send({ email: 'attacker@example.com' });
      expect(demoEmailRes.status).toBe(403);
    });

    it('changes password for normal user, increments tokenVersion, and issues a fresh access token', async () => {
      const res = await request(app)
        .patch('/api/v1/users/me/password')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({
          currentPassword: 'OldPassword1!',
          newPassword: 'NewStrongPassword2!',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeTypeOf('string');
      expect(state.users[0]?.tokenVersion).toBe(1);

      // Old access token must now be rejected because tokenVersion incremented
      const oldTokenCheck = await request(app)
        .get('/api/v1/listings/me')
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(oldTokenCheck.status).toBe(401);

      // New access token works immediately
      const newTokenCheck = await request(app)
        .get('/api/v1/listings/me')
        .set('Authorization', `Bearer ${res.body.data.accessToken as string}`);
      expect(newTokenCheck.status).toBe(200);
    });
  });

  describe('Cloudinary Image Upload Validation', () => {
    // Minimal valid 8-byte PNG signature header
    const validPngBuffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
    ]);

    it('uploads a valid PNG image via mocked Cloudinary provider', async () => {
      const res = await request(app)
        .post('/api/v1/uploads/image')
        .set('Authorization', `Bearer ${sellerToken}`)
        .field('folder', 'listings')
        .attach('image', validPngBuffer, {
          filename: 'photo.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(201);
      expect(mockUploadFn).toHaveBeenCalledTimes(1);
      expect(res.body.data).toEqual({
        url: 'https://res.cloudinary.com/swaply/image/upload/v1/swaply/listings/mock.png',
        publicId: 'swaply/listings/mock',
      });
    });

    it('rejects non-image MIME types with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/v1/uploads/image')
        .set('Authorization', `Bearer ${sellerToken}`)
        .attach('image', Buffer.from('not an image'), {
          filename: 'script.txt',
          contentType: 'text/plain',
        });

      expect(res.status).toBe(400);
      expect(mockUploadFn).not.toHaveBeenCalled();
    });

    it('rejects spoofed PNG files with invalid magic bytes (400)', async () => {
      const res = await request(app)
        .post('/api/v1/uploads/image')
        .set('Authorization', `Bearer ${sellerToken}`)
        .attach('image', Buffer.from('fake png payload'), {
          filename: 'fake.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(400);
      expect(mockUploadFn).not.toHaveBeenCalled();
    });

    it('rejects files larger than 5MB with 413 Payload Too Large', async () => {
      const oversizedBuffer = Buffer.concat([
        validPngBuffer,
        Buffer.alloc(5 * 1024 * 1024 + 1024),
      ]);

      const res = await request(app)
        .post('/api/v1/uploads/image')
        .set('Authorization', `Bearer ${sellerToken}`)
        .attach('image', oversizedBuffer, {
          filename: 'huge.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
      expect(mockUploadFn).not.toHaveBeenCalled();
    });
  });
});