import {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  Order,
  OrderStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';
import { AppError } from '../../shared/errors/AppError';

export interface OrderWithDetailsRecord {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  amountCents: number;
  status: OrderStatus;
  stripeSessionId: string | null;
  stripeCheckoutUrl: string | null;
  idempotencyKey: string;
  createdAt: Date;
  updatedAt: Date;
  listing: {
    id: string;
    title: string;
    priceCents: number;
    category: ListingCategory;
    condition: ListingCondition;
    status: ListingStatus;
    images: string[];
    reservedUntil: Date | null;
  };
  buyer: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
  seller: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
  review: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: Date;
  } | null;
}

interface LockedListingRow {
  id: string;
  seller_id: string;
  title: string;
  price_cents: number;
  status: ListingStatus;
  reserved_until: Date | null;
  reserved_by_id: string | null;
  images: string[];
}

export interface ReserveListingResult {
  order: Order;
  listingTitle: string;
  listingImageUrl?: string;
  reservedUntil: Date;
}

export type CompleteOrderWebhookResult =
  | {
      outcome: 'COMPLETED';
      orderId: string;
      listingId: string;
      sellerId: string;
      buyerId: string;
      listingTitle: string;
      amountCents: number;
    }
  | { outcome: 'ALREADY_PAID'; orderId: string }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'SOLD_TO_ANOTHER_BUYER'; orderId: string; listingId: string };

const orderDetailSelect = {
  id: true,
  listingId: true,
  buyerId: true,
  sellerId: true,
  amountCents: true,
  status: true,
  stripeSessionId: true,
  stripeCheckoutUrl: true,
  idempotencyKey: true,
  createdAt: true,
  updatedAt: true,
  listing: {
    select: {
      id: true,
      title: true,
      priceCents: true,
      category: true,
      condition: true,
      status: true,
      images: true,
      reservedUntil: true,
    },
  },
  buyer: {
    select: {
      id: true,
      username: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
  seller: {
    select: {
      id: true,
      username: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
  review: {
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
    },
  },
} satisfies Prisma.OrderSelect;

export class OrdersRepository {
  constructor(private db: PrismaClient = defaultPrisma) {}

  setDb(db: PrismaClient): void {
    this.db = db;
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<OrderWithDetailsRecord | null> {
    return this.db.order.findUnique({
      where: { idempotencyKey },
      select: orderDetailSelect,
    });
  }

  async findById(id: string): Promise<OrderWithDetailsRecord | null> {
    return this.db.order.findUnique({
      where: { id },
      select: orderDetailSelect,
    });
  }

  async findByStripeSessionId(
    stripeSessionId: string
  ): Promise<OrderWithDetailsRecord | null> {
    return this.db.order.findUnique({
      where: { stripeSessionId },
      select: orderDetailSelect,
    });
  }

  async findMyOrders(
    userId: string,
    role: 'buyer' | 'seller',
    page: number,
    limit: number
  ): Promise<{ items: OrderWithDetailsRecord[]; total: number }> {
    const where: Prisma.OrderWhereInput =
      role === 'seller' ? { sellerId: userId } : { buyerId: userId };
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.db.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: orderDetailSelect,
      }),
      this.db.order.count({ where }),
    ]);

    return { items, total };
  }

  /**
   * Phase 1 (Atomic DB Transaction with Row-Level Lock):
   * Locks the listing row with SELECT ... FOR UPDATE, lazily expires stale
   * reservations, creates the PENDING order, and reserves the listing for 15m.
   */
  async reserveListingAndCreateOrder(params: {
    listingId: string;
    buyerId: string;
    idempotencyKey: string;
    reservationMinutes: number;
  }): Promise<ReserveListingResult> {
    return this.db.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<LockedListingRow[]>`
        SELECT id, seller_id, title, price_cents, status, reserved_until, reserved_by_id, images
        FROM "listings"
        WHERE id = ${params.listingId}::uuid
        FOR UPDATE
      `;

      const listing = lockedRows[0];
      if (!listing) {
        throw AppError.notFound('Listing not found');
      }

      if (listing.seller_id === params.buyerId) {
        throw AppError.badRequest('You cannot purchase your own listing');
      }

      const now = new Date();

      if (listing.status === ListingStatus.SOLD) {
        throw AppError.conflict('This listing has already been sold');
      }

      if (listing.status === ListingStatus.RESERVED) {
        const isExpired =
          listing.reserved_until !== null &&
          listing.reserved_until.getTime() <= now.getTime();

        if (!isExpired) {
          throw AppError.conflict(
            'This listing is currently reserved by another buyer'
          );
        }

        // Lazy expiration inside the row lock: expire stale PENDING orders
        await tx.order.updateMany({
          where: {
            listingId: listing.id,
            status: OrderStatus.PENDING,
          },
          data: { status: OrderStatus.EXPIRED },
        });
      }

      const reservedUntil = new Date(
        now.getTime() + params.reservationMinutes * 60 * 1000
      );

      await tx.listing.update({
        where: { id: listing.id },
        data: {
          status: ListingStatus.RESERVED,
          reservedById: params.buyerId,
          reservedUntil,
        },
      });

      const order = await tx.order.create({
        data: {
          listingId: listing.id,
          buyerId: params.buyerId,
          sellerId: listing.seller_id,
          amountCents: listing.price_cents,
          status: OrderStatus.PENDING,
          idempotencyKey: params.idempotencyKey,
        },
      });

      return {
        order,
        listingTitle: listing.title,
        listingImageUrl: listing.images[0],
        reservedUntil,
      };
    });
  }

  async attachStripeSession(
    orderId: string,
    stripeSessionId: string,
    stripeCheckoutUrl: string
  ): Promise<Order> {
    return this.db.order.update({
      where: { id: orderId },
      data: {
        stripeSessionId,
        stripeCheckoutUrl,
      },
    });
  }

  /**
   * Compensating Rollback: if Stripe session creation fails after Phase 1 commit,
   * immediately release the listing and mark the order CANCELLED.
   */
  async rollbackFailedCheckout(orderId: string, listingId: string, buyerId: string): Promise<void> {
    await this.db.$transaction(async (tx) => {
      await tx.order.updateMany({
        where: { id: orderId, status: OrderStatus.PENDING },
        data: { status: OrderStatus.CANCELLED },
      });

      await tx.listing.updateMany({
        where: {
          id: listingId,
          status: ListingStatus.RESERVED,
          reservedById: buyerId,
        },
        data: {
          status: ListingStatus.AVAILABLE,
          reservedById: null,
          reservedUntil: null,
        },
      });
    });
  }

  async cancelPendingOrder(
    orderId: string,
    actorBuyerId: string
  ): Promise<{ order: Order; stripeSessionId: string | null }> {
    return this.db.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id: orderId } });
      if (!existing) {
        throw AppError.notFound('Order not found');
      }

      if (existing.buyerId !== actorBuyerId) {
        throw AppError.forbidden('Only the buyer can cancel this order');
      }

      if (existing.status !== OrderStatus.PENDING) {
        throw AppError.conflict(
          `Cannot cancel an order with status ${existing.status}`
        );
      }

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.CANCELLED },
      });

      await tx.listing.updateMany({
        where: {
          id: existing.listingId,
          status: ListingStatus.RESERVED,
          reservedById: actorBuyerId,
        },
        data: {
          status: ListingStatus.AVAILABLE,
          reservedById: null,
          reservedUntil: null,
        },
      });

      return {
        order: updatedOrder,
        stripeSessionId: existing.stripeSessionId,
      };
    });
  }

  async completeOrderFromWebhook(
    stripeSessionId: string,
    metadataOrderId?: string
  ): Promise<CompleteOrderWebhookResult> {
    return this.db.$transaction(async (tx) => {
      const order =
        (await tx.order.findUnique({ where: { stripeSessionId } })) ??
        (metadataOrderId
          ? await tx.order.findUnique({ where: { id: metadataOrderId } })
          : null);

      if (!order) {
        return { outcome: 'NOT_FOUND' };
      }

      if (order.status === OrderStatus.PAID) {
        return { outcome: 'ALREADY_PAID', orderId: order.id };
      }

      const lockedListings = await tx.$queryRaw<LockedListingRow[]>`
        SELECT id, seller_id, title, price_cents, status, reserved_until, reserved_by_id, images
        FROM "listings"
        WHERE id = ${order.listingId}::uuid
        FOR UPDATE
      `;

      const listing = lockedListings[0];
      if (!listing) {
        return { outcome: 'NOT_FOUND' };
      }

      // Late-payment edge case: if already sold to another buyer, do NOT overwrite
      if (listing.status === ListingStatus.SOLD) {
        const paidOrder = await tx.order.findFirst({
          where: {
            listingId: listing.id,
            status: OrderStatus.PAID,
          },
          select: { id: true, buyerId: true },
        });
        if (paidOrder && paidOrder.id !== order.id) {
          return {
            outcome: 'SOLD_TO_ANOTHER_BUYER',
            orderId: order.id,
            listingId: listing.id,
          };
        }
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PAID,
          stripeSessionId,
        },
      });

      await tx.listing.update({
        where: { id: listing.id },
        data: {
          status: ListingStatus.SOLD,
          reservedUntil: null,
          reservedById: order.buyerId,
        },
      });

      return {
        outcome: 'COMPLETED',
        orderId: order.id,
        listingId: listing.id,
        sellerId: order.sellerId,
        buyerId: order.buyerId,
        listingTitle: listing.title,
        amountCents: order.amountCents,
      };
    });
  }

  async expireOrderFromWebhook(
    stripeSessionId: string,
    metadataOrderId?: string
  ): Promise<{ expired: boolean; orderId?: string }> {
    return this.db.$transaction(async (tx) => {
      const order =
        (await tx.order.findUnique({ where: { stripeSessionId } })) ??
        (metadataOrderId
          ? await tx.order.findUnique({ where: { id: metadataOrderId } })
          : null);

      if (!order || order.status !== OrderStatus.PENDING) {
        return { expired: false, orderId: order?.id };
      }

      await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.EXPIRED },
      });

      await tx.listing.updateMany({
        where: {
          id: order.listingId,
          status: ListingStatus.RESERVED,
          reservedById: order.buyerId,
        },
        data: {
          status: ListingStatus.AVAILABLE,
          reservedById: null,
          reservedUntil: null,
        },
      });

      return { expired: true, orderId: order.id };
    });
  }
}

export const ordersRepository = new OrdersRepository();