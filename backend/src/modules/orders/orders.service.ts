import { NotificationType, OrderStatus } from '@prisma/client';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import {
  stripePaymentProvider,
  StripePaymentProvider,
} from '../../infrastructure/stripe/stripe.service';
import { AppError } from '../../shared/errors/AppError';
import { DomainNotifier } from '../../shared/types/notifier';
import { notificationsService } from '../notifications/notifications.service';
import {
  ordersRepository,
  OrdersRepository,
  OrderWithDetailsRecord,
} from './orders.repository';

export const RESERVATION_DURATION_MINUTES = 15;

export interface CheckoutSessionDto {
  orderId: string;
  checkoutUrl: string;
  reservedUntil: string;
}

function formatCentsForNotification(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export class OrdersService {
  constructor(
    private readonly repository: OrdersRepository = ordersRepository,
    private stripeProvider: StripePaymentProvider = stripePaymentProvider,
    private notifier: DomainNotifier = notificationsService
  ) {}

  setStripeProvider(provider: StripePaymentProvider): void {
    this.stripeProvider = provider;
  }

  setNotifier(notifier: DomainNotifier): void {
    this.notifier = notifier;
  }

  async createCheckout(params: {
    listingId: string;
    buyerId: string;
    idempotencyKey: string;
  }): Promise<{ statusCode: 200 | 201; data: CheckoutSessionDto }> {
    const existing = await this.repository.findByIdempotencyKey(
      params.idempotencyKey
    );

    if (existing) {
      if (
        existing.buyerId !== params.buyerId ||
        existing.listingId !== params.listingId
      ) {
        throw AppError.conflict(
          'Idempotency-Key was already used for a different checkout request'
        );
      }

      if (
        existing.status === OrderStatus.PENDING &&
        existing.stripeSessionId &&
        existing.stripeCheckoutUrl &&
        existing.listing.reservedUntil &&
        existing.listing.reservedUntil.getTime() > Date.now()
      ) {
        return {
          statusCode: 200,
          data: {
            orderId: existing.id,
            checkoutUrl: existing.stripeCheckoutUrl,
            reservedUntil: existing.listing.reservedUntil.toISOString(),
          },
        };
      }

      throw AppError.conflict(
        `Idempotency-Key belongs to an order that is no longer active (${existing.status})`
      );
    }

    const reservation = await this.repository.reserveListingAndCreateOrder({
      listingId: params.listingId,
      buyerId: params.buyerId,
      idempotencyKey: params.idempotencyKey,
      reservationMinutes: RESERVATION_DURATION_MINUTES,
    });

    try {
      const session = await this.stripeProvider.createCheckoutSession({
        orderId: reservation.order.id,
        listingId: params.listingId,
        buyerId: params.buyerId,
        listingTitle: reservation.listingTitle,
        listingImageUrl: reservation.listingImageUrl,
        amountCents: reservation.order.amountCents,
        idempotencyKey: params.idempotencyKey,
        expiresAtUnixSeconds: Math.floor(
          reservation.reservedUntil.getTime() / 1000
        ),
        successUrl: `${env.FRONTEND_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${env.FRONTEND_URL}/checkout/cancel?order_id=${reservation.order.id}`,
      });

      await this.repository.attachStripeSession(
        reservation.order.id,
        session.sessionId,
        session.checkoutUrl
      );

      return {
        statusCode: 201,
        data: {
          orderId: reservation.order.id,
          checkoutUrl: session.checkoutUrl,
          reservedUntil: reservation.reservedUntil.toISOString(),
        },
      };
    } catch (error: unknown) {
      logger.error(
        {
          err: error,
          orderId: reservation.order.id,
          listingId: params.listingId,
        },
        'Stripe session creation failed; executing compensating rollback'
      );

      await this.repository.rollbackFailedCheckout(
        reservation.order.id,
        params.listingId,
        params.buyerId
      );

      throw error;
    }
  }

  async listMyOrders(
    userId: string,
    role: 'buyer' | 'seller',
    page: number,
    limit: number
  ): Promise<{
    items: OrderWithDetailsRecord[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const { items, total } = await this.repository.findMyOrders(
      userId,
      role,
      page,
      limit
    );

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async getOrderById(
    orderId: string,
    actorUserId: string
  ): Promise<OrderWithDetailsRecord> {
    const order = await this.repository.findById(orderId);
    if (!order) {
      throw AppError.notFound('Order not found');
    }

    if (order.buyerId !== actorUserId && order.sellerId !== actorUserId) {
      throw AppError.forbidden('You do not have access to this order');
    }

    return order;
  }

  async getOrderBySessionId(
    stripeSessionId: string,
    actorBuyerId: string
  ): Promise<OrderWithDetailsRecord> {
    const order = await this.repository.findByStripeSessionId(stripeSessionId);
    if (!order) {
      throw AppError.notFound('Order not found for this checkout session');
    }

    if (order.buyerId !== actorBuyerId) {
      throw AppError.forbidden('Only the buyer can view this checkout session');
    }

    return order;
  }

  async cancelOrder(
    orderId: string,
    actorBuyerId: string
  ): Promise<{ orderId: string; status: OrderStatus }> {
    const { order, stripeSessionId } = await this.repository.cancelPendingOrder(
      orderId,
      actorBuyerId
    );

    if (stripeSessionId) {
      try {
        await this.stripeProvider.expireCheckoutSession(stripeSessionId);
      } catch (err: unknown) {
        logger.warn(
          { err, orderId, stripeSessionId },
          'Best-effort Stripe session expire failed after local cancel'
        );
      }
    }

    return {
      orderId: order.id,
      status: order.status,
    };
  }

  async handleStripeWebhook(
    rawBody: Buffer,
    signatureHeader: string | undefined
  ): Promise<{ received: true; handled: string }> {
    if (!signatureHeader || signatureHeader.trim().length === 0) {
      throw AppError.badRequest('Missing stripe-signature header');
    }

    const event = this.stripeProvider.verifyAndParseWebhook(
      rawBody,
      signatureHeader
    );

    if (event.type === 'checkout.session.completed') {
      if (event.paymentStatus !== 'paid') {
        return { received: true, handled: 'ignored_unpaid_session' };
      }

      const result = await this.repository.completeOrderFromWebhook(
        event.sessionId,
        event.orderId
      );

      if (result.outcome === 'COMPLETED') {
        await this.notifier.notifyBestEffort({
          userId: result.sellerId,
          type: NotificationType.ORDER_PAID,
          title: 'Your item has been sold!',
          body: `"${result.listingTitle}" sold for ${formatCentsForNotification(result.amountCents)}.`,
          metadata: {
            orderId: result.orderId,
            listingId: result.listingId,
            buyerId: result.buyerId,
          },
        });
      }

      if (result.outcome === 'SOLD_TO_ANOTHER_BUYER') {
        logger.error(
          {
            orderId: result.orderId,
            listingId: result.listingId,
            stripeSessionId: event.sessionId,
          },
          'CRITICAL: Late payment webhook received for listing already sold to another buyer — manual refund required'
        );
      }

      return { received: true, handled: result.outcome };
    }

    if (event.type === 'checkout.session.expired') {
      const result = await this.repository.expireOrderFromWebhook(
        event.sessionId,
        event.orderId
      );
      return {
        received: true,
        handled: result.expired ? 'EXPIRED' : 'IGNORED_NOT_PENDING',
      };
    }

    return { received: true, handled: `ignored:${event.rawType}` };
  }
}

export const ordersService = new OrdersService();