import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Compass,
  Loader2,
  Receipt,
  RefreshCw,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { useLazyGetOrderBySessionIdQuery } from '../features/orders/ordersApi';
import type { OrderItem } from '../features/orders/orderTypes';
import {
  CHECKOUT_POLL_INTERVAL_MS,
  CHECKOUT_POLL_MAX_ATTEMPTS,
  evaluateCheckoutPollState,
  formatOrderDate,
} from '../features/orders/orderUtils';
import { ReviewModal } from '../features/reviews/ReviewModal';
import { baseApi } from '../shared/api/baseApi';
import { Avatar } from '../shared/components/Avatar';
import { SafeImage } from '../shared/components/SafeImage';
import { parseApiError } from '../shared/utils/apiError';
import { formatPriceCents } from '../shared/utils/formatPriceCents';

type SuccessViewState =
  | { phase: 'POLLING'; attempts: number; order: OrderItem | null }
  | { phase: 'PAID'; order: OrderItem }
  | { phase: 'TIMEOUT'; order: OrderItem }
  | { phase: 'TERMINAL_FAILURE'; order: OrderItem }
  | { phase: 'ERROR'; message: string };

export function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id')?.trim() ?? '';
  const dispatch = useAppDispatch();

  const [fetchBySession] = useLazyGetOrderBySessionIdQuery();
  const [viewState, setViewState] = useState<SuccessViewState>(() =>
    sessionId
      ? { phase: 'POLLING', attempts: 0, order: null }
      : {
          phase: 'ERROR',
          message: 'Missing checkout session identifier in the URL.',
        }
  );
  const [pollRunId, setPollRunId] = useState(0);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const invalidatedOrderIdRef = useRef<string | null>(null);

  const invalidatePaidCaches = useCallback(
    (order: OrderItem) => {
      if (invalidatedOrderIdRef.current === order.id) return;
      invalidatedOrderIdRef.current = order.id;
      dispatch(
        baseApi.util.invalidateTags([
          { type: 'Orders', id: 'LIST' },
          { type: 'Orders', id: order.id },
          { type: 'Listings', id: 'LIST' },
          { type: 'Listings', id: 'MINE' },
          { type: 'Listings', id: order.listingId },
          'UserProfile',
        ])
      );
    },
    [dispatch]
  );

  useEffect(() => {
    if (!sessionId) {
      setViewState({
        phase: 'ERROR',
        message: 'Missing checkout session identifier in the URL.',
      });
      return;
    }

    let cancelled = false;
    let timerId: number | undefined;
    let attempt = 0;

    setViewState({ phase: 'POLLING', attempts: 0, order: null });

    const runCheck = async () => {
      attempt += 1;
      try {
        // preferCacheValue = false ensures every poll hits the backend
        const res = await fetchBySession(sessionId, false).unwrap();
        if (cancelled) return;

        const order = res.data.order;
        const decision = evaluateCheckoutPollState(
          order.status,
          attempt,
          CHECKOUT_POLL_MAX_ATTEMPTS
        );

        if (decision === 'STOP_PAID') {
          invalidatePaidCaches(order);
          setViewState({ phase: 'PAID', order });
          return;
        }

        if (decision === 'STOP_TERMINAL_FAILURE') {
          setViewState({ phase: 'TERMINAL_FAILURE', order });
          return;
        }

        if (decision === 'STOP_TIMEOUT') {
          setViewState({ phase: 'TIMEOUT', order });
          return;
        }

        setViewState({ phase: 'POLLING', attempts: attempt, order });
        timerId = window.setTimeout(() => {
          void runCheck();
        }, CHECKOUT_POLL_INTERVAL_MS);
      } catch (err: unknown) {
        if (cancelled) return;
        const parsed = parseApiError(
          err,
          'We could not retrieve your order details.'
        );
        setViewState({ phase: 'ERROR', message: parsed.message });
      }
    };

    void runCheck();

    return () => {
      cancelled = true;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [sessionId, pollRunId, fetchBySession, invalidatePaidCaches]);

  const handleManualRefresh = () => {
    setPollRunId((prev) => prev + 1);
  };

  if (viewState.phase === 'POLLING') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#24201a] text-[#d6b685]">
            <Loader2 className="h-7 w-7 animate-spin" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
            Confirming your payment...
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">
            We are waiting for Stripe to confirm your transaction. This usually
            takes just a few seconds.
          </p>
          <p className="mt-4 text-xs text-[#8b8882]">
            Status check {Math.max(1, viewState.attempts)} of{' '}
            {CHECKOUT_POLL_MAX_ATTEMPTS}
          </p>
        </div>
      </div>
    );
  }

  if (viewState.phase === 'TIMEOUT') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-amber-500/30 bg-[#151619] p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
            <Clock className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
            Payment is still being confirmed...
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#b6b3ac]">
            Your payment confirmation is taking slightly longer than usual. Your
            order{' '}
            <span className="font-mono text-xs text-[#f5f3ef]">
              #{viewState.order.id.slice(0, 8)}
            </span>{' '}
            will update automatically as soon as Stripe finishes processing.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleManualRefresh}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh status</span>
            </button>
            <Link
              to="/account/purchases"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#363941] bg-[#1c1e22] px-5 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60"
            >
              <Receipt className="h-4 w-4 text-[#d6b685]" />
              <span>View My Purchases</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (viewState.phase === 'TERMINAL_FAILURE' || viewState.phase === 'ERROR') {
    const message =
      viewState.phase === 'TERMINAL_FAILURE'
        ? `This checkout session was ${viewState.order.status.toLowerCase()} and no payment was completed.`
        : viewState.message;

    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-[#2c2f36] bg-[#151619] p-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <AlertCircle className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
            Order could not be confirmed
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">{message}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/account/purchases"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
            >
              <Receipt className="h-4 w-4" />
              <span>Go to My Purchases</span>
            </Link>
            <Link
              to="/discover"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#363941] bg-[#1c1e22] px-5 text-sm font-medium text-[#f5f3ef]"
            >
              <Compass className="h-4 w-4 text-[#d6b685]" />
              <span>Back to Discover</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { order } = viewState;
  const sellerFullName =
    `${order.seller.firstName} ${order.seller.lastName}`.trim();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 shadow-2xl sm:p-10">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#f5f3ef] sm:text-3xl">
            Payment confirmed!
          </h1>
          <p className="mt-1.5 text-sm text-[#b6b3ac]">
            Your purchase is complete. Here is your order summary.
          </p>
        </div>

        {/* Order Summary Card */}
        <div className="mt-8 rounded-2xl border border-[#26282e] bg-[#181a1f] p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link
              to={`/listings/${order.listing.id}`}
              className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[#2c2f36] bg-[#f4efe6]"
            >
              <SafeImage
                src={order.listing.images[0] ?? null}
                alt={order.listing.title}
                className="h-full w-full object-cover"
              />
            </Link>

            <div className="min-w-0 flex-1">
              <span className="inline-flex rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                Paid
              </span>
              <h2 className="mt-1.5 truncate text-base font-semibold text-[#f5f3ef]">
                {order.listing.title}
              </h2>
              <p className="mt-1 text-xl font-bold text-[#d6b685]">
                {formatPriceCents(order.amountCents)}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#22242a] pt-4 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[#8b8882]">Order ID</p>
              <p className="mt-0.5 font-mono text-[#f5f3ef]">{order.id}</p>
            </div>
            <div>
              <p className="text-[#8b8882]">Completed on</p>
              <p className="mt-0.5 text-[#f5f3ef]">
                {formatOrderDate(order.updatedAt)}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#22242a] pt-4">
            <Link
              to={`/users/${order.seller.username}`}
              className="flex items-center gap-3 hover:opacity-90"
            >
              <Avatar
                src={order.seller.avatarUrl}
                firstName={order.seller.firstName}
                lastName={order.seller.lastName}
                username={order.seller.username}
                size="sm"
              />
              <div>
                <p className="text-xs text-[#8b8882]">Seller</p>
                <p className="text-sm font-medium text-[#f5f3ef]">
                  {sellerFullName}{' '}
                  <span className="text-[#b6b3ac]">
                    @{order.seller.username}
                  </span>
                </p>
              </div>
            </Link>

            {order.review && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#d6b685]/40 bg-[#24201a] px-3 py-1 text-xs font-semibold text-[#d6b685]">
                <Star className="h-3.5 w-3.5 fill-[#d6b685]" />
                <span>{order.review.rating}/5 Reviewed</span>
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {!order.review && (
            <button
              type="button"
              onClick={() => setIsReviewModalOpen(true)}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
            >
              <Star className="h-4 w-4" />
              <span>Leave a Review</span>
            </button>
          )}
          <Link
            to="/account/purchases"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#363941] bg-[#1c1e22] px-5 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60"
          >
            <Receipt className="h-4 w-4 text-[#d6b685]" />
            <span>View My Purchases</span>
          </Link>
          <Link
            to="/discover"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#2c2f36] bg-transparent px-5 text-sm font-medium text-[#d2cfc8] transition hover:border-[#363941] hover:text-[#f5f3ef]"
          >
            <Compass className="h-4 w-4" />
            <span>Continue Browsing</span>
          </Link>
        </div>
      </div>

      <ReviewModal
        isOpen={isReviewModalOpen}
        orderId={order.id}
        listingTitle={order.listing.title}
        sellerName={sellerFullName}
        sellerUsername={order.seller.username}
        onClose={() => setIsReviewModalOpen(false)}
        onSuccess={handleManualRefresh}
      />
    </div>
  );
}