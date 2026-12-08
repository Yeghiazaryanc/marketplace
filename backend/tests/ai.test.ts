import http from 'node:http';
import { AddressInfo } from 'node:net';
import {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  PrismaClient,
} from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import {
  AiProvider,
  ConciergeStreamParams,
  EMBEDDING_DIMENSIONS,
} from '../src/infrastructure/ai/ai.types';
import { openAiProvider } from '../src/infrastructure/ai/openai.provider';
import { prisma as realPrisma } from '../src/infrastructure/db/prisma';
import { aiRepository } from '../src/modules/ai/ai.repository';
import { createAiRouter } from '../src/modules/ai/ai.routes';
import {
  isAllowedCloudinaryImageUrl,
  parseConciergeQueryFilters,
} from '../src/modules/ai/ai.schema';
import { aiService } from '../src/modules/ai/ai.service';
import { listingsRepository } from '../src/modules/listings/listings.repository';
import { listingsService } from '../src/modules/listings/listings.service';
import { errorHandler } from '../src/shared/middlewares/error.middleware';
import { createAiLimiter } from '../src/shared/middlewares/rateLimit.middleware';
import { signAccessToken } from '../src/shared/utils/jwt';

const USERS = {
  buyer: '11111111-1111-4111-8111-111111111101',
  seller: '11111111-1111-4111-8111-111111111102',
};

const LISTINGS = {
  headphones: '22222222-2222-4222-8222-222222222201',
  soldLaptop: '22222222-2222-4222-8222-222222222202',
  expensiveCamera: '22222222-2222-4222-8222-222222222203',
};

interface ParsedSseFrame {
  event: string;
  data: Record<string, unknown>;
}

interface CatalogEntry {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
  status: ListingStatus;
  reservedUntil: Date | null;
  reservedById: string | null;
  images: string[];
  createdAt: Date;
  updatedAt: Date;
  seller: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
}

function parseSseFrames(rawText: string): ParsedSseFrame[] {
  const blocks = rawText
    .split('\n\n')
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block) => {
    let event = 'message';
    let dataStr = '{}';
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataStr = line.slice(5).trim();
      }
    }
    return {
      event,
      data: JSON.parse(dataStr) as Record<string, unknown>,
    };
  });
}

function createFakeVector(fill = 0.01): number[] {
  return Array.from({ length: EMBEDDING_DIMENSIONS }, () => fill);
}

function createAiDbStub() {
  const now = new Date();
  const seller = {
    id: USERS.seller,
    username: 'alex_seller',
    firstName: 'Alex',
    lastName: 'Morgan',
    avatarUrl: null,
  };

  const catalog: CatalogEntry[] = [
    {
      id: LISTINGS.headphones,
      sellerId: USERS.seller,
      title: 'Sony WH-1000XM4 Wireless Headphones',
      description: 'Noise-cancelling over-ear headphones in like new condition.',
      priceCents: 18500,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      reservedUntil: null,
      reservedById: null,
      images: ['https://res.cloudinary.com/demo/headphones.jpg'],
      createdAt: now,
      updatedAt: now,
      seller,
    },
    {
      id: LISTINGS.soldLaptop,
      sellerId: USERS.seller,
      title: 'Already Sold Laptop',
      description: 'Should never appear in concierge results.',
      priceCents: 22000,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.GOOD,
      status: ListingStatus.SOLD,
      reservedUntil: null,
      reservedById: null,
      images: ['https://res.cloudinary.com/demo/laptop.jpg'],
      createdAt: now,
      updatedAt: now,
      seller,
    },
    {
      id: LISTINGS.expensiveCamera,
      sellerId: USERS.seller,
      title: 'Pro Mirrorless Camera',
      description: 'High-end mirrorless body with lens.',
      priceCents: 89000,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.GREAT,
      status: ListingStatus.AVAILABLE,
      reservedUntil: null,
      reservedById: null,
      images: ['https://res.cloudinary.com/demo/camera.jpg'],
      createdAt: now,
      updatedAt: now,
      seller,
    },
  ];

  const favorites = [{ userId: USERS.buyer, listingId: LISTINGS.headphones }];
  const users = [
    { id: USERS.buyer, tokenVersion: 0 },
    { id: USERS.seller, tokenVersion: 0 },
  ];

  const updatedEmbeddings: Array<{ listingId: string; vector: string }> = [];

  const stub = {
    user: {
      findUnique: async ({ where }: { where: { id?: string } }) =>
        users.find((u) => u.id === where.id) ?? null,
    },
    favorite: {
      findMany: async ({
        where,
      }: {
        where: { userId: string; listingId: { in: string[] } };
      }) =>
        favorites.filter(
          (f) =>
            f.userId === where.userId &&
            where.listingId.in.includes(f.listingId)
        ),
    },
    $executeRaw: async (
      _strings: TemplateStringsArray,
      vectorLiteral: string,
      listingId: string
    ) => {
      updatedEmbeddings.push({ listingId, vector: vectorLiteral });
      return 1;
    },
    $queryRaw: async (query: { values?: unknown[] }) => {
      const numericValues = (query.values ?? []).filter(
        (v): v is number => typeof v === 'number' && v >= 100
      );
      const maxCents = numericValues[0];

      return catalog
        .filter((item) => item.status === ListingStatus.AVAILABLE)
        .filter((item) =>
          maxCents !== undefined ? item.priceCents <= maxCents : true
        )
        .map((item) => ({
          id: item.id,
          seller_id: item.sellerId,
          title: item.title,
          description: item.description,
          price_cents: item.priceCents,
          category: item.category,
          condition: item.condition,
          status: item.status,
          reserved_until: item.reservedUntil,
          images: item.images,
          created_at: item.createdAt,
          updated_at: item.updatedAt,
          seller_username: item.seller.username,
          seller_first_name: item.seller.firstName,
          seller_last_name: item.seller.lastName,
          seller_avatar_url: item.seller.avatarUrl,
          similarity: 0.89,
        }));
    },
    listing: {
      findMany: async ({
        where,
      }: {
        where?: { AND?: Array<Record<string, unknown>> };
      }) => {
        const clauses = where?.AND ?? [];
        return catalog.filter((item) => {
          if (item.status !== ListingStatus.AVAILABLE) return false;
          for (const clause of clauses) {
            if (clause.category && item.category !== clause.category) return false;
            if (clause.condition && item.condition !== clause.condition) return false;
            const price = clause.priceCents as { gte?: number; lte?: number } | undefined;
            if (price?.gte !== undefined && item.priceCents < price.gte) return false;
            if (price?.lte !== undefined && item.priceCents > price.lte) return false;
          }
          return true;
        });
      },
      create: async ({
        data,
      }: {
        data: {
          sellerId: string;
          title: string;
          description: string;
          priceCents: number;
          category: ListingCategory;
          condition: ListingCondition;
          status: ListingStatus;
          images: string[];
        };
      }) => {
        const created: CatalogEntry = {
          id: '22222222-2222-4222-8222-222222222299',
          ...data,
          reservedUntil: null,
          reservedById: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          seller,
        };
        catalog.push(created);
        return created;
      },
    },
  };

  return {
    db: stub as unknown as PrismaClient,
    updatedEmbeddings,
  };
}

describe('AI Commerce Suite (Hybrid RAG, SSE, Smart Listing Draft, SSRF & Fallbacks)', () => {
  let app: ReturnType<typeof createApp>;
  let buyerToken: string;
  let sellerToken: string;
  let mockProvider: AiProvider;
  let createEmbeddingMock: ReturnType<typeof vi.fn>;
  let streamConciergeMock: ReturnType<typeof vi.fn>;
  let generateDraftMock: ReturnType<typeof vi.fn>;
  let isConfiguredMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    const stub = createAiDbStub();
    aiRepository.setDb(stub.db);
    listingsRepository.setDb(stub.db);
    realPrisma.user.findUnique = stub.db.user.findUnique;

    isConfiguredMock = vi.fn(() => true);
    createEmbeddingMock = vi.fn().mockResolvedValue(createFakeVector(0.02));
    streamConciergeMock = vi
      .fn()
      .mockImplementation(async (params: ConciergeStreamParams) => {
        params.onToken('I recommend ');
        params.onToken('Sony WH-1000XM4 Wireless Headphones ($185).');
        return {
          finishReason: 'stop',
          usage: { promptTokens: 80, completionTokens: 15, totalTokens: 95 },
        };
      });
    generateDraftMock = vi.fn().mockResolvedValue({
      rawJson: {
        title: 'Sony WH-1000XM4 Noise-Cancelling Headphones',
        description:
          'Clean over-ear wireless headphones with carrying case and USB-C charging cable.',
        category: 'ELECTRONICS',
        condition: 'LIKE_NEW',
        suggestedPriceCents: 18500,
        reasoning: 'Comparable like-new units sell between $170 and $200.',
      },
    });

    mockProvider = {
      isConfigured: isConfiguredMock,
      createEmbedding: createEmbeddingMock,
      streamConciergeReply: streamConciergeMock,
      generateListingDraft: generateDraftMock,
    };

    aiService.setProvider(mockProvider);
    listingsService.setEmbeddingSync(aiService);

    buyerToken = signAccessToken(USERS.buyer, 0);
    sellerToken = signAccessToken(USERS.seller, 0);
    app = createApp();
  });

  afterEach(() => {
    aiService.setProvider(openAiProvider);
  });

  describe('Deterministic Query Filter Parsing & SSRF Validator', () => {
    it('extracts price upper/lower bounds, between ranges, category, condition, and keywords', () => {
      const f1 = parseConciergeQueryFilters(
        'Looking for like new wireless headphones under $300'
      );
      expect(f1.category).toBe(ListingCategory.ELECTRONICS);
      expect(f1.condition).toBe(ListingCondition.LIKE_NEW);
      expect(f1.maxPriceCents).toBe(30000);
      expect(f1.minPriceCents).toBeUndefined();
      expect(f1.keywords).toContain('headphones');

      const f2 = parseConciergeQueryFilters(
        'Mountain bike between $150 and $450.50 in great condition'
      );
      expect(f2.category).toBe(ListingCategory.SPORTS);
      expect(f2.condition).toBe(ListingCondition.GREAT);
      expect(f2.minPriceCents).toBe(15000);
      expect(f2.maxPriceCents).toBe(45050);
    });

    it('enforces strict SSRF allowlist for Cloudinary image URLs', () => {
      expect(
        isAllowedCloudinaryImageUrl(
          'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'
        )
      ).toBe(true);
      expect(
        isAllowedCloudinaryImageUrl('http://res.cloudinary.com/demo/sample.jpg')
      ).toBe(false);
      expect(
        isAllowedCloudinaryImageUrl('http://169.254.169.254/latest/meta-data/')
      ).toBe(false);
      expect(
        isAllowedCloudinaryImageUrl('http://localhost:4001/secret.png')
      ).toBe(false);
      expect(
        isAllowedCloudinaryImageUrl('https://user:pass@res.cloudinary.com/a.jpg')
      ).toBe(false);
      expect(
        isAllowedCloudinaryImageUrl('https://evil.com/res.cloudinary.com/a.jpg')
      ).toBe(false);
    });
  });

  describe('POST /api/v1/ai/concierge (Hybrid RAG + SSE + Fallback + Abort)', () => {
    it('streams listings -> tokens -> done, excludes SOLD items, and computes isFavorited', async () => {
      const res = await request(app)
        .post('/api/v1/ai/concierge')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ query: 'Find electronics headphones under $300' });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/event-stream');

      const frames = parseSseFrames(res.text);
      expect(frames.map((f) => f.event)).toEqual([
        'listings',
        'token',
        'token',
        'done',
      ]);

      const listingsPayload = frames[0]!.data as {
        items: Array<{ id: string; status: string; isFavorited: boolean }>;
        mode: string;
        filtersApplied: { maxPriceCents?: number };
      };

      expect(listingsPayload.mode).toBe('semantic');
      expect(listingsPayload.filtersApplied.maxPriceCents).toBe(30000);
      expect(listingsPayload.items).toHaveLength(1);
      expect(listingsPayload.items[0]?.id).toBe(LISTINGS.headphones);
      expect(listingsPayload.items[0]?.status).toBe('AVAILABLE');
      expect(listingsPayload.items[0]?.isFavorited).toBe(true);

      const donePayload = frames[frames.length - 1]!.data as {
        finishReason: string;
        degraded: boolean;
      };
      expect(donePayload.finishReason).toBe('stop');
      expect(donePayload.degraded).toBe(false);
    });

    it('gracefully falls back to SQL keyword search (degraded: true) when AI provider fails', async () => {
      createEmbeddingMock.mockRejectedValueOnce(new Error('OpenAI timeout'));

      const res = await request(app)
        .post('/api/v1/ai/concierge')
        .send({ query: 'headphones under $300' });

      expect(res.status).toBe(200);
      const frames = parseSseFrames(res.text);
      expect(frames[0]?.event).toBe('listings');
      expect(frames[0]?.data.mode).toBe('fallback');
      expect(frames.some((f) => f.event === 'token')).toBe(true);

      const done = frames[frames.length - 1]!;
      expect(done.event).toBe('done');
      expect(done.data.degraded).toBe(true);
    });

    it('aborts upstream LLM stream via AbortController when client disconnects mid-stream', async () => {
      let capturedSignal: AbortSignal | null = null;
      let streamStartedResolve!: () => void;
      const streamStarted = new Promise<void>((r) => {
        streamStartedResolve = r;
      });

      streamConciergeMock.mockImplementationOnce(
        async (params: ConciergeStreamParams) => {
          capturedSignal = params.signal;
          params.onToken('Starting...');
          streamStartedResolve();

          await new Promise<void>((resolve) => {
            if (params.signal.aborted) {
              resolve();
              return;
            }
            params.signal.addEventListener('abort', () => resolve(), {
              once: true,
            });
          });
          return { finishReason: 'aborted' };
        }
      );

      const server = http.createServer(app);
      await new Promise<void>((resolve) => server.listen(0, () => resolve()));
      const port = (server.address() as AddressInfo).port;

      try {
        const clientAbort = new AbortController();
        const fetchPromise = fetch(`http://127.0.0.1:${port}/api/v1/ai/concierge`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: 'wireless headphones' }),
          signal: clientAbort.signal,
        }).catch(() => undefined);

        await streamStarted;
        clientAbort.abort();
        await fetchPromise;

        await new Promise((resolve) => setTimeout(resolve, 40));

        expect(capturedSignal).not.toBeNull();
        expect(capturedSignal!.aborted).toBe(true);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });

  describe('POST /api/v1/ai/listing-draft (Auth, SSRF, Zod & 503 Handling)', () => {
    it('requires authentication (401) and returns Zod-validated draft for valid Cloudinary image', async () => {
      const unauth = await request(app)
        .post('/api/v1/ai/listing-draft')
        .send({ notes: 'Sony headphones' });
      expect(unauth.status).toBe(401);

      const res = await request(app)
        .post('/api/v1/ai/listing-draft')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({
          imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/item.jpg',
          notes: 'Lightly used with original case',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.draft).toEqual({
        title: 'Sony WH-1000XM4 Noise-Cancelling Headphones',
        description:
          'Clean over-ear wireless headphones with carrying case and USB-C charging cable.',
        category: 'ELECTRONICS',
        condition: 'LIKE_NEW',
        suggestedPriceCents: 18500,
        reasoning: 'Comparable like-new units sell between $170 and $200.',
      });
    });

    it('blocks non-Cloudinary SSRF URLs with 400 Bad Request', async () => {
      const metadataRes = await request(app)
        .post('/api/v1/ai/listing-draft')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ imageUrl: 'http://169.254.169.254/latest/meta-data/' });
      expect(metadataRes.status).toBe(400);

      const localhostRes = await request(app)
        .post('/api/v1/ai/listing-draft')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ imageUrl: 'http://localhost:4001/api/v1/health' });
      expect(localhostRes.status).toBe(400);

      expect(generateDraftMock).not.toHaveBeenCalled();
    });

    it('returns clean 503 AI_UNAVAILABLE when provider fails or returns invalid Zod payload', async () => {
      generateDraftMock.mockResolvedValueOnce({
        rawJson: {
          title: 'X',
          category: 'INVALID_ENUM',
          suggestedPriceCents: -50,
        },
      });

      const invalidOutputRes = await request(app)
        .post('/api/v1/ai/listing-draft')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ notes: 'Used phone' });
      expect(invalidOutputRes.status).toBe(503);
      expect(invalidOutputRes.body.error.code).toBe('AI_UNAVAILABLE');

      isConfiguredMock.mockReturnValueOnce(false);
      const unconfiguredRes = await request(app)
        .post('/api/v1/ai/listing-draft')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ notes: 'Used phone' });
      expect(unconfiguredRes.status).toBe(503);
      expect(unconfiguredRes.body.error.code).toBe('AI_UNAVAILABLE');
    });
  });

  describe('AI Rate Limiting & Non-Blocking Listing Embedding Hook', () => {
    it('returns 429 AI_RATE_LIMIT_EXCEEDED when AI rate limit is exceeded', async () => {
      const limitedApp = express();
      limitedApp.use(express.json());
      limitedApp.use(
        '/api/v1/ai',
        createAiRouter(createAiLimiter({ windowMs: 60_000, max: 2 }))
      );
      limitedApp.use(errorHandler);

      const r1 = await request(limitedApp)
        .post('/api/v1/ai/concierge')
        .send({ query: 'headphones' });
      const r2 = await request(limitedApp)
        .post('/api/v1/ai/concierge')
        .send({ query: 'headphones' });
      const r3 = await request(limitedApp)
        .post('/api/v1/ai/concierge')
        .send({ query: 'headphones' });

      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(429);
      expect(r3.body.error.code).toBe('AI_RATE_LIMIT_EXCEEDED');
    });

    it('never fails POST /api/v1/listings when background embedding generation throws', async () => {
      createEmbeddingMock.mockRejectedValueOnce(
        new Error('OpenAI 502 Bad Gateway')
      );

      const res = await request(app)
        .post('/api/v1/listings')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({
          title: 'Mechanical Keyboard',
          description: 'Compact 75% wireless mechanical keyboard with tactile switches.',
          priceCents: 12000,
          category: 'ELECTRONICS',
          condition: 'LIKE_NEW',
          images: ['https://res.cloudinary.com/demo/keyboard.jpg'],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.listing.title).toBe('Mechanical Keyboard');
      expect(createEmbeddingMock).toHaveBeenCalledTimes(1);
    });
  });
});
