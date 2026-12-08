import {
  Listing,
  ListingCategory,
  ListingCondition,
  ListingStatus,
  Order,
  OrderStatus,
  PrismaClient,
  User,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { prisma as realPrisma } from '../src/infrastructure/db/prisma';
import {
  ParsedStripeWebhookEvent,
  StripePaymentProvider,
} from '../src/infrastructure/stripe/stripe.service';
import { ordersRepository } from '../src/modules/orders/orders.repository';
import { ordersService } from '../src/modules/orders/orders.service';
import { reviewsRepository } from '../src/modules/reviews/reviews.repository';
import { AppError } from '../src/shared/errors/AppError';
import { signAccessToken } from '../src/shared/utils/jwt';
import { reviewsService } from '../src/modules/reviews/reviews.service';

const USERS = {
  seller: '11111111-1111-4111-8111-111111111101',
  buyerA: '11111111-1111-4111-8111-111111111102',
  buyerB: '11111111-1111-4111-8111-111111111103',
};

const LISTINGS = {
  available: '22222222-2222-4222-8222-222222222201',
  expiredReserved: '22222222-2222-4222-8222-222222222202',
};

interface StoredReview {
  id: string;
  orderId: string;
  reviewerId: string;
  targetUserId: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

function createOrdersReviewsStub() {
  let seq = 1;
  // Serializes $transaction calls to simulate PostgreSQL row-level SELECT ... FOR UPDATE locking
  let txLock: Promise<void> = Promise.resolve();

  const users: User[] = [
    {
      id: USERS.seller,
      email: 'seller@swaply.test',
      username: 'seller_u',
      passwordHash: 'hash',
      firstName: 'Alex',
      lastName: 'Seller',
      bio: '',
      avatarUrl: null,
      isDemo: false,
      demoRole: null,
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: USERS.buyerA,
      email: 'buyera@swaply.test',
      username: 'buyer_a',
      passwordHash: 'hash',
      firstName: 'Maya',
      lastName: 'BuyerA',
      bio: '',
      avatarUrl: null,
      isDemo: false,
      demoRole: null,
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: USERS.buyerB,
      email: 'buyerb@swaply.test',
      username: 'buyer_b',
      passwordHash: 'hash',
      firstName: 'Liam',
      lastName: 'BuyerB',
      bio: '',
      avatarUrl: null,
      isDemo: false,
      demoRole: null,
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const listings: Listing[] = [
    {
      id: LISTINGS.available,
      sellerId: USERS.seller,
      title: 'Graphite Smartphone',
      description: 'Mint condition',
      priceCents: 49900,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      reservedUntil: null,
      reservedById: null,
      images: ['https://res.cloudinary.com/demo/phone.jpg'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: LISTINGS.expiredReserved,
      sellerId: USERS.seller,
      title: 'Expired Reserved Bike',
      description: 'Reservation expired 10 minutes ago',
      priceCents: 25000,
      category: ListingCategory.SPORTS,
      condition: ListingCondition.GREAT,
      status: ListingStatus.RESERVED,
      reservedUntil: new Date(Date.now() - 10 * 60 * 1000),
      reservedById: USERS.buyerA,
      images: ['https://res.cloudinary.com/demo/bike.jpg'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const orders: Order[] = [
    {
      id: '33333333-3333-4333-8333-333333333399',
      listingId: LISTINGS.expiredReserved,
      buyerId: USERS.buyerA,
      sellerId: USERS.seller,
      amountCents: 25000,
      status: OrderStatus.PENDING,
      stripeSessionId: 'cs_test_expired_old',
      stripeCheckoutUrl: 'https://checkout.stripe.test/old',
      idempotencyKey: 'old-expired-idem-key',
      createdAt: new Date(Date.now() - 25 * 60 * 1000),
      updatedAt: new Date(Date.now() - 25 * 60 * 1000),
    },
  ];

  const reviews: StoredReview[] = [];

  const hydrateOrder = (order: Order) => {
    const listing = listings.find((l) => l.id === order.listingId)!;
    const buyer = users.find((u) => u.id === order.buyerId)!;
    const seller = users.find((u) => u.id === order.sellerId)!;
    const review = reviews.find((r) => r.orderId === order.id) ?? null;

    return {
      ...order,
      listing: {
        id: listing.id,
        title: listing.title,
        priceCents: listing.priceCents,
        category: listing.category,
        condition: listing.condition,
        status: listing.status,
        images: listing.images,
        reservedUntil: listing.reservedUntil,
      },
      buyer: {
        id: buyer.id,
        username: buyer.username,
        firstName: buyer.firstName,
        lastName: buyer.lastName,
        avatarUrl: buyer.avatarUrl,
      },
      seller: {
        id: seller.id,
        username: seller.username,
        firstName: seller.firstName,
        lastName: seller.lastName,
        avatarUrl: seller.avatarUrl,
      },
      review: review
        ? {
            id: review.id,
            rating: review.rating,
            comment: review.comment,
            createdAt: review.createdAt,
          }
        : null,
    };
  };

  const txClient = {
    $queryRaw: async (_strings: TemplateStringsArray, listingId: string) => {
      const found = listings.find((l) => l.id === listingId);
      if (!found) return [];
      return [
        {
          id: found.id,
          seller_id: found.sellerId,
          title: found.title,
          price_cents: found.priceCents,
          status: found.status,
          reserved_until: found.reservedUntil,
          reserved_by_id: found.reservedById,
          images: found.images,
        },
      ];
    },
    listing: {
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Listing>;
      }) => {
        const found = listings.find((l) => l.id === where.id)!;
        Object.assign(found, data, { updatedAt: new Date() });
        return found;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id?: string; status?: ListingStatus; reservedById?: string };
        data: Partial<Listing>;
      }) => {
        let count = 0;
        for (const l of listings) {
          if (
            (!where.id || l.id === where.id) &&
            (!where.status || l.status === where.status) &&
            (!where.reservedById || l.reservedById === where.reservedById)
          ) {
            Object.assign(l, data, { updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      },
    },
    order: {
      findUnique: async ({
        where,
        select,
      }: {
        where: { id?: string; idempotencyKey?: string; stripeSessionId?: string };
        select?: Record<string, unknown>;
      }) => {
        const found =
          (where.id ? orders.find((o) => o.id === where.id) : undefined) ??
          (where.idempotencyKey
            ? orders.find((o) => o.idempotencyKey === where.idempotencyKey)
            : undefined) ??
          (where.stripeSessionId
            ? orders.find((o) => o.stripeSessionId === where.stripeSessionId)
            : undefined) ??
          null;
        if (!found) return null;
        return select ? hydrateOrder(found) : found;
      },
      findFirst: async ({
        where,
      }: {
        where: { listingId?: string; status?: OrderStatus };
      }) => {
        return (
          orders.find(
            (o) =>
              (!where.listingId || o.listingId === where.listingId) &&
              (!where.status || o.status === where.status)
          ) ?? null
        );
      },
      findMany: async ({
        where,
      }: {
        where: { buyerId?: string; sellerId?: string };
      }) => {
        return orders
          .filter(
            (o) =>
              (!where.buyerId || o.buyerId === where.buyerId) &&
              (!where.sellerId || o.sellerId === where.sellerId)
          )
          .map(hydrateOrder);
      },
      count: async ({
        where,
      }: {
        where: { buyerId?: string; sellerId?: string };
      }) => {
        return orders.filter(
          (o) =>
            (!where.buyerId || o.buyerId === where.buyerId) &&
            (!where.sellerId || o.sellerId === where.sellerId)
        ).length;
      },
      create: async ({
        data,
      }: {
        data: Omit<Order, 'id' | 'stripeSessionId' | 'stripeCheckoutUrl' | 'createdAt' | 'updatedAt'>;
      }) => {
        const now = new Date();
        const created: Order = {
          ...data,
          id: `33333333-3333-4333-8333-${String(seq++).padStart(12, '0')}`,
          stripeSessionId: null,
          stripeCheckoutUrl: null,
          createdAt: now,
          updatedAt: now,
        };
        orders.push(created);
        return created;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Order>;
      }) => {
        const found = orders.find((o) => o.id === where.id)!;
        Object.assign(found, data, { updatedAt: new Date() });
        return found;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id?: string; listingId?: string; status?: OrderStatus };
        data: Partial<Order>;
      }) => {
        let count = 0;
        for (const o of orders) {
          if (
            (!where.id || o.id === where.id) &&
            (!where.listingId || o.listingId === where.listingId) &&
            (!where.status || o.status === where.status)
          ) {
            Object.assign(o, data, { updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      },
    },
    review: {
      findUnique: async ({ where }: { where: { orderId: string } }) => {
        return reviews.find((r) => r.orderId === where.orderId) ?? null;
      },
      create: async ({
        data,
      }: {
        data: Omit<StoredReview, 'id' | 'createdAt'>;
      }) => {
        const created: StoredReview = {
          ...data,
          id: `44444444-4444-4444-8444-${String(seq++).padStart(12, '0')}`,
          createdAt: new Date(),
        };
        reviews.push(created);
        const reviewer = users.find((u) => u.id === created.reviewerId)!;
        return {
          ...created,
          reviewer: {
            id: reviewer.id,
            username: reviewer.username,
            firstName: reviewer.firstName,
            lastName: reviewer.lastName,
            avatarUrl: reviewer.avatarUrl,
          },
        };
      },
      findMany: async ({ where }: { where: { targetUserId: string } }) => {
        return reviews
          .filter((r) => r.targetUserId === where.targetUserId)
          .map((r) => {
            const reviewer = users.find((u) => u.id === r.reviewerId)!;
            return {
              ...r,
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
      count: async ({ where }: { where: { targetUserId: string } }) => {
        return reviews.filter((r) => r.targetUserId === where.targetUserId).length;
      },
    },
    user: {
      findUnique: async ({ where }: { where: { id?: string } }) => {
        return users.find((u) => u.id === where.id) ?? null;
      },
    },
  };

  const stub = {
    ...txClient,
    $transaction: async <T>(fn: (tx: typeof txClient) => Promise<T>): Promise<T> => {
      const prev = txLock;
      let release!: () => void;
      txLock = new Promise<void>((resolve) => {
        release = resolve;
      });
      await prev;
      try {
        return await fn(txClient);
      } finally {
        release();
      }
    },
  };

  return {
    db: stub as unknown as PrismaClient,
    listings,
    orders,
    reviews,
  };
}

describe('Orders Checkout, Concurrency, Webhooks & Reviews', () => {
  let app: ReturnType<typeof createApp>;
  let state: ReturnType<typeof createOrdersReviewsStub>;
  let sellerToken: string;
  let buyerAToken: string;
  let buyerBToken: string;
  let mockCreateSession: ReturnType<typeof vi.fn>;
  let mockExpireSession: ReturnType<typeof vi.fn>;
  let mockVerifyWebhook: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    state = createOrdersReviewsStub();
    ordersRepository.setDb(state.db);
    reviewsRepository.setDb(state.db);
    realPrisma.user.findUnique = state.db.user.findUnique;

    let sessionSeq = 1;
    mockCreateSession = vi.fn().mockImplementation(async () => ({
      sessionId: `cs_test_session_${sessionSeq++}`,
      checkoutUrl: `https://checkout.stripe.test/pay/session_${sessionSeq}`,
    }));
    mockExpireSession = vi.fn().mockResolvedValue(undefined);
    mockVerifyWebhook = vi.fn(
      (rawBody: Buffer, sig: string): ParsedStripeWebhookEvent => {
        if (sig !== 'valid_sig') {
          throw AppError.badRequest('Invalid Stripe webhook signature');
        }
        return JSON.parse(rawBody.toString('utf8')) as ParsedStripeWebhookEvent;
      }
    );

    const mockStripe: StripePaymentProvider = {
      createCheckoutSession: mockCreateSession,
      expireCheckoutSession: mockExpireSession,
      verifyAndParseWebhook: mockVerifyWebhook,
    };
    ordersService.setStripeProvider(mockStripe);
    const noopNotifier = { notifyBestEffort: vi.fn().mockResolvedValue(undefined) };
    ordersService.setNotifier(noopNotifier);
    reviewsService.setNotifier(noopNotifier);

    sellerToken = signAccessToken(USERS.seller, 0);
    buyerAToken = signAccessToken(USERS.buyerA, 0);
    buyerBToken = signAccessToken(USERS.buyerB, 0);

    app = createApp();
  });

  it('prevents double-purchase race condition: 2 concurrent checkouts -> one 201, one 409', async () => {
    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/v1/orders/checkout')
        .set('Authorization', `Bearer ${buyerAToken}`)
        .set('Idempotency-Key', 'idem-race-buyer-a')
        .send({ listingId: LISTINGS.available }),
      request(app)
        .post('/api/v1/orders/checkout')
        .set('Authorization', `Bearer ${buyerBToken}`)
        .set('Idempotency-Key', 'idem-race-buyer-b')
        .send({ listingId: LISTINGS.available }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(mockCreateSession).toHaveBeenCalledTimes(1);
  });

  it('enforces Idempotency-Key replay without creating a duplicate order or Stripe session', async () => {
    const first = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .set('Idempotency-Key', 'idem-repeat-key-01')
      .send({ listingId: LISTINGS.available });

    expect(first.status).toBe(201);

    const replay = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .set('Idempotency-Key', 'idem-repeat-key-01')
      .send({ listingId: LISTINGS.available });

    expect(replay.status).toBe(200);
    expect(replay.body.data.orderId).toBe(first.body.data.orderId);
    expect(replay.body.data.checkoutUrl).toBe(first.body.data.checkoutUrl);
    expect(mockCreateSession).toHaveBeenCalledTimes(1);
  });

  it('lazily expires stale RESERVED listings and allows a new buyer to reserve', async () => {
    const res = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${buyerBToken}`)
      .set('Idempotency-Key', 'idem-lazy-expire-01')
      .send({ listingId: LISTINGS.expiredReserved });

    expect(res.status).toBe(201);
    const oldOrder = state.orders.find(
      (o) => o.id === '33333333-3333-4333-8333-333333333399'
    );
    expect(oldOrder?.status).toBe(OrderStatus.EXPIRED);
  });

  it('executes compensating rollback when Stripe session creation fails', async () => {
    mockCreateSession.mockRejectedValueOnce(
      AppError.serviceUnavailable('Stripe API timeout')
    );

    const res = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .set('Idempotency-Key', 'idem-stripe-fail-01')
      .send({ listingId: LISTINGS.available });

    expect(res.status).toBe(503);
    const listing = state.listings.find((l) => l.id === LISTINGS.available)!;
    expect(listing.status).toBe(ListingStatus.AVAILABLE);
    expect(listing.reservedById).toBeNull();
    expect(listing.reservedUntil).toBeNull();
  });

  it('verifies raw-body webhook signature (400 on invalid), completes order idempotently (200), and enforces Order IDOR (403)', async () => {
    const checkout = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .set('Idempotency-Key', 'idem-webhook-flow-01')
      .send({ listingId: LISTINGS.available });

    const orderId = checkout.body.data.orderId as string;
    const orderRecord = state.orders.find((o) => o.id === orderId)!;

    // Order IDOR: buyerB cannot view buyerA's order
    const idorRes = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${buyerBToken}`);
    expect(idorRes.status).toBe(403);

    // Invalid webhook signature -> 400
    const badSigRes = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'invalid_sig')
      .send(JSON.stringify({ type: 'checkout.session.completed' }));
    expect(badSigRes.status).toBe(400);

    // Valid checkout.session.completed -> Order PAID & Listing SOLD
    const webhookPayload = JSON.stringify({
      type: 'checkout.session.completed',
      sessionId: orderRecord.stripeSessionId,
      paymentStatus: 'paid',
      orderId,
    });

    const okWebhook = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'valid_sig')
      .send(webhookPayload);
    expect(okWebhook.status).toBe(200);
    expect(okWebhook.body.data.handled).toBe('COMPLETED');

    // Duplicate webhook delivery -> idempotent 200 ALREADY_PAID
    const dupWebhook = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'valid_sig')
      .send(webhookPayload);
    expect(dupWebhook.status).toBe(200);
    expect(dupWebhook.body.data.handled).toBe('ALREADY_PAID');

    // Reviews guards: non-buyer -> 403, valid buyer -> 201, duplicate -> 409
    const nonBuyerReview = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${buyerBToken}`)
      .send({ orderId, rating: 5, comment: 'Not my order' });
    expect(nonBuyerReview.status).toBe(403);

    const validReview = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ orderId, rating: 5, comment: 'Fast delivery!' });
    expect(validReview.status).toBe(201);
    expect(validReview.body.data.review.targetUserId).toBe(USERS.seller);

    const dupReview = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ orderId, rating: 4, comment: 'Duplicate' });
    expect(dupReview.status).toBe(409);
  });

  it('allows buyer to cancel PENDING order and blocks seller/unpaid reviews (409)', async () => {
    const checkout = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .set('Idempotency-Key', 'idem-cancel-flow-01')
      .send({ listingId: LISTINGS.available });

    const orderId = checkout.body.data.orderId as string;

    // Review on unpaid PENDING order -> 409
    const unpaidReview = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .send({ orderId, rating: 5, comment: 'Too early' });
    expect(unpaidReview.status).toBe(409);

    // Cancel by buyer -> 200 and listing released back to AVAILABLE
    const cancelRes = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${buyerAToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe(OrderStatus.CANCELLED);
    expect(mockExpireSession).toHaveBeenCalledTimes(1);

    const listing = state.listings.find((l) => l.id === LISTINGS.available)!;
    expect(listing.status).toBe(ListingStatus.AVAILABLE);

    // Self-purchase guard -> 400
    const selfBuy = await request(app)
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${sellerToken}`)
      .set('Idempotency-Key', 'idem-self-buy-01')
      .send({ listingId: LISTINGS.available });
    expect(selfBuy.status).toBe(400);
  });
});