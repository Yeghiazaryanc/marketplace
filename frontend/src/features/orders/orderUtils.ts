import type { OrderItem, OrderRole, OrderStatus } from './orderTypes';

export const CHECKOUT_POLL_INTERVAL_MS = 2000;
export const CHECKOUT_POLL_MAX_ATTEMPTS = 10;

/**
 * Generates an RFC-compliant Idempotency-Key using crypto.randomUUID()
 * with a deterministic-safe fallback for non-secure contexts.
 */
export function generateIdempotencyKey(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `chk_${crypto.randomUUID()}`;
  }

  const timestamp = Date.now().toString(36);
  const randA = Math.random().toString(36).slice(2, 10);
  const randB = Math.random().toString(36).slice(2, 10);
  return `chk_${timestamp}_${randA}${randB}`;
}

export type CheckoutPollDecision =
  | 'POLL'
  | 'STOP_PAID'
  | 'STOP_TERMINAL_FAILURE'
  | 'STOP_TIMEOUT';

/**
 * Pure state machine deciding whether CheckoutSuccessPage should keep polling
 * GET /api/v1/orders/by-session/:sessionId or transition to a terminal UI state.
 */
export function evaluateCheckoutPollState(
  status: OrderStatus | undefined,
  attemptCount: number,
  maxAttempts = CHECKOUT_POLL_MAX_ATTEMPTS
): CheckoutPollDecision {
  if (status === 'PAID') {
    return 'STOP_PAID';
  }

  if (status === 'CANCELLED' || status === 'EXPIRED') {
    return 'STOP_TERMINAL_FAILURE';
  }

  if (attemptCount >= maxAttempts) {
    return 'STOP_TIMEOUT';
  }

  return 'POLL';
}

export type CancelReleaseOutcome =
  | 'RELEASED'
  | 'ALREADY_RELEASED'
  | 'ERROR';

/**
 * Classifies POST /api/v1/orders/:id/cancel outcomes on /checkout/cancel.
 * A 409 Conflict (already cancelled/expired) is treated as a clean idempotent release.
 */
export function classifyCancelReleaseOutcome(
  succeeded: boolean,
  errorStatus: number | null
): CancelReleaseOutcome {
  if (succeeded) {
    return 'RELEASED';
  }
  if (errorStatus === 409) {
    return 'ALREADY_RELEASED';
  }
  return 'ERROR';
}

export interface OrderActionVisibility {
  showCancelReservation: boolean;
  showLeaveReview: boolean;
  showReviewedBadge: boolean;
}

/**
 * Determines which buyer/seller action controls should be rendered on an Order card.
 */
export function getOrderActionVisibility(
  order: Pick<OrderItem, 'status' | 'review'>,
  role: OrderRole
): OrderActionVisibility {
  if (role !== 'buyer') {
    return {
      showCancelReservation: false,
      showLeaveReview: false,
      showReviewedBadge: false,
    };
  }

  const isPending = order.status === 'PENDING';
  const isPaid = order.status === 'PAID';
  const hasReview = order.review !== null;

  return {
    showCancelReservation: isPending,
    showLeaveReview: isPaid && !hasReview,
    showReviewedBadge: isPaid && hasReview,
  };
}

export function formatOrderDate(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}