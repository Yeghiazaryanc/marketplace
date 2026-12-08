import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Star,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { CancelOrderModal } from '../features/orders/CancelOrderModal';
import {
  useCancelOrderMutation,
  useGetMyOrdersQuery,
} from '../features/orders/ordersApi';
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  type OrderItem,
  type OrderRole,
} from '../features/orders/orderTypes';
import {
  formatOrderDate,
  getOrderActionVisibility,
} from '../features/orders/orderUtils';
import { ReviewModal } from '../features/reviews/ReviewModal';
import { Avatar } from '../shared/components/Avatar';
import { SafeImage } from '../shared/components/SafeImage';
import { pushToast } from '../shared/toast/toastSlice';
import { parseApiError } from '../shared/utils/apiError';
import { formatPriceCents } from '../shared/utils/formatPriceCents';

export function AccountPurchasesPage() {
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const role: OrderRole =
    searchParams.get('tab') === 'sales' ? 'seller' : 'buyer';
  const [page, setPage] = useState(1);

  const [orderToCancel, setOrderToCancel] = useState<OrderItem | null>(null);
  const [orderToReview, setOrderToReview] = useState<OrderItem | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useGetMyOrdersQuery(
    { role, page, limit: 10 }
  );
  const [cancelOrder, { isLoading: isCancelling }] = useCancelOrderMutation();

  const items = data?.data.items ?? [];
  const meta = data?.data.meta;

  const handleTabChange = (nextRole: OrderRole) => {
    if (nextRole === role) return;
    setPage(1);
    if (nextRole === 'seller') {
      setSearchParams({ tab: 'sales' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const handleConfirmCancel = async () => {
    if (!orderToCancel) return;
    try {
      await cancelOrder(orderToCancel.id).unwrap();
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Reservation cancelled',
          description: `"${orderToCancel.listing.title}" is available again.`,
        })
      );
      setOrderToCancel(null);
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Could not cancel this reservation.');
      setOrderToCancel(null);
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Cancel failed',
          description: apiErr.message,
        })
      );
    }
  };

  return (
    <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 sm:p-8">
      <div className="border-b border-[#22242a] pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#f5f3ef]">
          My purchases &amp; sales
        </h1>
        <p className="mt-1 text-sm text-[#b6b3ac]">
          Track your orders, manage active reservations, and leave seller
          reviews.
        </p>

        {/* Role Tabs */}
        <div
          role="tablist"
          aria-label="Order role filter"
          className="mt-5 flex flex-wrap gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={role === 'buyer'}
            onClick={() => handleTabChange('buyer')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
              role === 'buyer'
                ? 'border-[#d6b685]/60 bg-[#24201a] text-[#d6b685]'
                : 'border-transparent bg-[#181a1f] text-[#d2cfc8] hover:border-[#2c2f36]'
            }`}
          >
            <Receipt className="h-4 w-4" />
            <span>Purchases</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={role === 'seller'}
            onClick={() => handleTabChange('seller')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
              role === 'seller'
                ? 'border-[#d6b685]/60 bg-[#24201a] text-[#d6b685]'
                : 'border-transparent bg-[#181a1f] text-[#d2cfc8] hover:border-[#2c2f36]'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Sales</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-3.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-2xl border border-[#22242a] bg-[#181a1f]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2c2f36] bg-[#181a1f] px-6 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-rose-400" />
            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              Unable to load {role === 'buyer' ? 'purchases' : 'sales'}
            </h2>
            <button
              type="button"
              disabled={isFetching}
              onClick={() => void refetch()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-4 py-2 text-sm font-semibold text-[#141414]"
            >
              <RefreshCw
                className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
              />
              <span>Retry</span>
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#22242a] bg-[#181a1f] px-6 py-14 text-center">
            {role === 'buyer' ? (
              <>
                <Receipt className="h-8 w-8 text-[#d6b685]" />
                <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
                  No purchases yet
                </h2>
                <p className="mt-1 max-w-sm text-sm text-[#b6b3ac]">
                  Items you reserve or buy on Swaply will show up right here.
                </p>
                <Link
                  to="/discover"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
                >
                  <Compass className="h-4 w-4" />
                  <span>Explore Discover</span>
                </Link>
              </>
            ) : (
              <>
                <Package className="h-8 w-8 text-[#d6b685]" />
                <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
                  No sales yet
                </h2>
                <p className="mt-1 max-w-sm text-sm text-[#b6b3ac]">
                  When buyers purchase your listings, your completed and pending
                  sales will appear here.
                </p>
                <Link
                  to="/sell"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Start selling</span>
                </Link>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {items.map((order) => {
                const counterparty =
                  role === 'buyer' ? order.seller : order.buyer;
                const actions = getOrderActionVisibility(order, role);

                return (
                  <article
                    key={order.id}
                    className="flex flex-col gap-4 rounded-2xl border border-[#26282e] bg-[#181a1f] p-4 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-4">
                        <Link
                          to={`/listings/${order.listing.id}`}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#2c2f36] bg-[#f4efe6]"
                        >
                          <SafeImage
                            src={order.listing.images[0] ?? null}
                            alt={order.listing.title}
                            className="h-full w-full object-cover"
                          />
                        </Link>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ORDER_STATUS_BADGE_CLASSES[order.status]}`}
                            >
                              {ORDER_STATUS_LABELS[order.status]}
                            </span>
                            <span className="text-xs text-[#9c9992]">
                              {formatOrderDate(order.createdAt)}
                            </span>
                          </div>

                          <Link
                            to={`/listings/${order.listing.id}`}
                            className="mt-1 block truncate text-sm font-semibold text-[#f5f3ef] transition hover:text-[#d6b685]"
                          >
                            {order.listing.title}
                          </Link>

                          <p className="mt-0.5 text-base font-bold text-[#d6b685]">
                            {formatPriceCents(order.amountCents)}
                          </p>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {actions.showCancelReservation && (
                          <button
                            type="button"
                            onClick={() => setOrderToCancel(order)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Cancel Reservation</span>
                          </button>
                        )}

                        {actions.showLeaveReview && (
                          <button
                            type="button"
                            onClick={() => setOrderToReview(order)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#d6b685] px-3.5 text-xs font-semibold text-[#141414] transition hover:bg-[#e2c598]"
                          >
                            <Star className="h-3.5 w-3.5" />
                            <span>Leave a Review</span>
                          </button>
                        )}

                        {actions.showReviewedBadge && order.review && (
                          <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#d6b685]/40 bg-[#24201a] px-3 text-xs font-semibold text-[#d6b685]">
                            <Star className="h-3.5 w-3.5 fill-[#d6b685]" />
                            <span>★ {order.review.rating}/5 Reviewed</span>
                          </span>
                        )}

                        {role === 'seller' && order.review && (
                          <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2c2f36] bg-[#151619] px-3 text-xs font-medium text-[#d2cfc8]">
                            <Star className="h-3.5 w-3.5 fill-[#d6b685] text-[#d6b685]" />
                            <span>Buyer rated {order.review.rating}/5</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Counterparty Footer */}
                    <div className="flex items-center justify-between gap-3 border-t border-[#22242a] pt-3">
                      <Link
                        to={`/users/${counterparty.username}`}
                        className="inline-flex items-center gap-2.5 text-xs text-[#b6b3ac] transition hover:text-[#d6b685]"
                      >
                        <Avatar
                          src={counterparty.avatarUrl}
                          firstName={counterparty.firstName}
                          lastName={counterparty.lastName}
                          username={counterparty.username}
                          size="xs"
                        />
                        <span>
                          {role === 'buyer' ? 'Seller' : 'Buyer'}:{' '}
                          <span className="font-medium text-[#f5f3ef]">
                            @{counterparty.username}
                          </span>
                        </span>
                      </Link>

                      <span className="font-mono text-[11px] text-[#8b8882]">
                        Order #{order.id.slice(0, 8)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>

            {meta && meta.totalPages > 1 && (
              <nav
                aria-label="Orders pagination"
                className="mt-8 flex items-center justify-between border-t border-[#22242a] pt-5"
              >
                <button
                  type="button"
                  disabled={meta.page <= 1 || isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2c2f36] bg-[#181a1f] px-3.5 text-xs font-medium text-[#f5f3ef] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>
                <span className="text-xs font-medium text-[#b6b3ac]">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2c2f36] bg-[#181a1f] px-3.5 text-xs font-medium text-[#f5f3ef] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </>
        )}
      </div>

      <CancelOrderModal
        isOpen={orderToCancel !== null}
        listingTitle={orderToCancel?.listing.title ?? ''}
        isCancelling={isCancelling}
        onConfirm={() => void handleConfirmCancel()}
        onClose={() => setOrderToCancel(null)}
      />

      <ReviewModal
        isOpen={orderToReview !== null}
        orderId={orderToReview?.id ?? ''}
        listingTitle={orderToReview?.listing.title ?? ''}
        sellerName={
          orderToReview
            ? `${orderToReview.seller.firstName} ${orderToReview.seller.lastName}`.trim()
            : ''
        }
        sellerUsername={orderToReview?.seller.username}
        onClose={() => setOrderToReview(null)}
      />
    </div>
  );
}