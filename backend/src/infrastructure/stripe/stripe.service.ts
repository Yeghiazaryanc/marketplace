import Stripe from 'stripe';
import { env } from '../../config/env';
import { AppError } from '../../shared/errors/AppError';

export interface CreateCheckoutSessionParams {
  orderId: string;
  listingId: string;
  buyerId: string;
  listingTitle: string;
  listingImageUrl?: string;
  amountCents: number;
  idempotencyKey: string;
  /** Unix timestamp in seconds — Stripe requires at least 30 minutes from now */
  expiresAtUnixSeconds: number;
  successUrl: string;
  cancelUrl: string;
}

export interface CreatedCheckoutSession {
  sessionId: string;
  checkoutUrl: string;
}

export type ParsedStripeWebhookEvent =
  | {
      type: 'checkout.session.completed';
      sessionId: string;
      paymentStatus: string;
      orderId?: string;
      listingId?: string;
      buyerId?: string;
    }
  | {
      type: 'checkout.session.expired';
      sessionId: string;
      orderId?: string;
      listingId?: string;
      buyerId?: string;
    }
  | {
      type: 'unhandled';
      rawType: string;
    };

export interface StripePaymentProvider {
  createCheckoutSession(
    params: CreateCheckoutSessionParams
  ): Promise<CreatedCheckoutSession>;
  expireCheckoutSession(sessionId: string): Promise<void>;
  verifyAndParseWebhook(
    rawBody: Buffer,
    signatureHeader: string
  ): ParsedStripeWebhookEvent;
}

export class StripeSdkProvider implements StripePaymentProvider {
  private client: Stripe | null = null;

  private getClient(): Stripe {
    if (this.client) return this.client;

    if (!env.STRIPE_SECRET_KEY) {
      throw AppError.serviceUnavailable(
        'Stripe Test Mode is not configured on this server (missing STRIPE_SECRET_KEY)'
      );
    }

    if (!env.STRIPE_SECRET_KEY.startsWith('sk_test_')) {
      throw AppError.serviceUnavailable(
        'Stripe live keys are rejected; only sk_test_ keys are allowed'
      );
    }

    this.client = new Stripe(env.STRIPE_SECRET_KEY);
    return this.client;
  }

  async createCheckoutSession(
    params: CreateCheckoutSessionParams
  ): Promise<CreatedCheckoutSession> {
    const stripe = this.getClient();

    // Stripe requires expires_at to be at least 30 minutes from creation time
    const minStripeExpiry = Math.floor(Date.now() / 1000) + 31 * 60;
    const safeExpiresAt = Math.max(params.expiresAtUnixSeconds, minStripeExpiry);

    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        expires_at: safeExpiresAt,
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        client_reference_id: params.orderId,
        metadata: {
          orderId: params.orderId,
          listingId: params.listingId,
          buyerId: params.buyerId,
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: params.amountCents,
              product_data: {
                name: params.listingTitle,
                ...(params.listingImageUrl
                  ? { images: [params.listingImageUrl] }
                  : {}),
              },
            },
          },
        ],
      },
      {
        idempotencyKey: `checkout:${params.idempotencyKey}`,
      }
    );

    if (!session.url) {
      throw AppError.serviceUnavailable(
        'Stripe did not return a checkout redirect URL'
      );
    }

    return {
      sessionId: session.id,
      checkoutUrl: session.url,
    };
  }

  async expireCheckoutSession(sessionId: string): Promise<void> {
    const stripe = this.getClient();
    await stripe.checkout.sessions.expire(sessionId);
  }

  verifyAndParseWebhook(
    rawBody: Buffer,
    signatureHeader: string
  ): ParsedStripeWebhookEvent {
    const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw AppError.serviceUnavailable(
        'Stripe webhook secret is not configured on this server'
      );
    }

    const stripe = this.getClient();
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(
        rawBody,
        signatureHeader,
        webhookSecret
      );
    } catch {
      throw AppError.badRequest('Invalid Stripe webhook signature');
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      return {
        type: 'checkout.session.completed',
        sessionId: session.id,
        paymentStatus: session.payment_status,
        orderId: session.metadata?.orderId ?? session.client_reference_id ?? undefined,
        listingId: session.metadata?.listingId,
        buyerId: session.metadata?.buyerId,
      };
    }

    if (event.type === 'checkout.session.expired') {
      const session = event.data.object as Stripe.Checkout.Session;
      return {
        type: 'checkout.session.expired',
        sessionId: session.id,
        orderId: session.metadata?.orderId ?? session.client_reference_id ?? undefined,
        listingId: session.metadata?.listingId,
        buyerId: session.metadata?.buyerId,
      };
    }

    return {
      type: 'unhandled',
      rawType: event.type,
    };
  }
}

export const stripePaymentProvider: StripePaymentProvider =
  new StripeSdkProvider();