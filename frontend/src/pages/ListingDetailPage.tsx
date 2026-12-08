import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Loader2,
  Lock,
  MessageSquare,
  Pencil,
  RefreshCw,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { DeleteListingModal } from '../features/listings/DeleteListingModal';
import {
  useDeleteListingMutation,
  useGetListingByIdQuery,
  useToggleFavoriteMutation,
} from '../features/listings/listingsApi';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  STATUS_LABELS,
  type ListingStatus,
} from '../features/listings/listingTypes';
import { formatRelativeDate } from '../features/listings/listingUtils';
import { useCreateCheckoutMutation } from '../features/orders/ordersApi';
import { generateIdempotencyKey } from '../features/orders/orderUtils';
import { baseApi } from '../shared/api/baseApi';
import { Avatar } from '../shared/components/Avatar';
import { SafeImage } from '../shared/components/SafeImage';
import { pushToast } from '../shared/toast/toastSlice';
import { parseApiError } from '../shared/utils/apiError';
import { formatPriceCents } from '../shared/utils/formatPriceCents';
import { useStartConversationMutation } from '../features/chat/chatApi';

const STATUS_BADGE_CLASSES: Record<ListingStatus, string> = {
  AVAILABLE: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  RESERVED: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  SOLD: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
};

function ListingDetailSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mb-6 h-5 w-32 animate-pulse rounded bg-[#1f2127]" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="aspect-[4/3.6] w-full animate-pulse rounded-3xl border border-[#26282e] bg-[#17191d]" />
          <div className="mt-3 flex gap-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-16 w-16 animate-pulse rounded-xl bg-[#17191d]"
              />
            ))}
          </div>
        </div>
        <div className="space-y-5 lg:col-span-5">
          <div className="h-6 w-28 animate-pulse rounded-full bg-[#1f2127]" />
          <div className="h-9 w-4/5 animate-pulse rounded bg-[#23262d]" />
          <div className="h-8 w-28 animate-pulse rounded bg-[#1f2127]" />
          <div className="h-32 w-full animate-pulse rounded-2xl bg-[#17191d]" />
          <div className="h-24 w-full animate-pulse rounded-2xl bg-[#17191d]" />
        </div>
      </div>
    </div>
  );
}

export function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Keeps the same Idempotency-Key across transient network retries for the same listing attempt
  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    idempotencyKeyRef.current = null;
    setActiveImageIndex(0);
  }, [id]);

  const { data, isLoading, isError, error, isFetching, refetch } =
    useGetListingByIdQuery(id ?? '', { skip: !id });

  const [toggleFavorite, { isLoading: isTogglingFav }] =
    useToggleFavoriteMutation();
  const [deleteListing, { isLoading: isDeleting }] = useDeleteListingMutation();
  const [createCheckout, { isLoading: isReserving }] =
    useCreateCheckoutMutation();
  const [startConversation, { isLoading: isStartingChat }] =
    useStartConversationMutation();

  if (isLoading) {
    return <ListingDetailSkeleton />;
  }

  const parsedError = isError ? parseApiError(error) : null;
  const isNotFound =
    !id || parsedError?.status === 404 || parsedError?.status === 400;

  if (isError && isNotFound) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#24201a] text-[#d6b685]">
            <ShoppingBag className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
            Listing not found
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">
            This item may have been removed by the seller or the link is
            invalid.
          </p>
          <Link
            to="/discover"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Discover</span>
          </Link>
        </div>
      </div>
    );
  }

  if (isError || !data?.data.listing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-3xl border border-[#2c2f36] bg-[#151619] p-10">
          <AlertCircle className="mx-auto h-9 w-9 text-rose-400" />
          <h1 className="mt-4 text-xl font-bold text-[#f5f3ef]">
            Could not load listing
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">
            {parsedError?.message ?? 'A network error occurred.'}
          </p>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
            />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  const listing = data.data.listing;
  const images = listing.images;
  const safeIndex =
    images.length > 0 ? Math.min(activeImageIndex, images.length - 1) : 0;
  const activeImageUrl = images[safeIndex] ?? null;

  const isOwner = Boolean(user && user.id === listing.sellerId);
  const isAvailable = listing.status === 'AVAILABLE';

  const handlePrevImage = () => {
    if (images.length <= 1) return;
    setActiveImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextImage = () => {
    if (images.length <= 1) return;
    setActiveImageIndex((prev) => (prev + 1) % images.length);
  };

  const handleFavoriteClick = () => {
    if (!user) {
      navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }
    if (isTogglingFav) return;
    void toggleFavorite({
      listingId: listing.id,
      nextFavorited: !listing.isFavorited,
    });
  };

  const handleBuyNowClick = async () => {
    if (!user) {
      navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }

    if (!isAvailable || isReserving) return;

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = generateIdempotencyKey();
    }

    try {
      const res = await createCheckout({
        listingId: listing.id,
        idempotencyKey: idempotencyKeyRef.current,
      }).unwrap();

      window.location.assign(res.data.checkoutUrl);
    } catch (err: unknown) {
      const apiErr = parseApiError(
        err,
        'Unable to start checkout. Please try again.'
      );

      if (apiErr.status === 409) {
        idempotencyKeyRef.current = null;
        dispatch(
          baseApi.util.invalidateTags([
            { type: 'Listings', id: listing.id },
            { type: 'Listings', id: 'LIST' },
          ])
        );
        dispatch(
          pushToast({
            variant: 'error',
            title: 'This item was just reserved or sold',
            description: 'The listing status has been refreshed.',
          })
        );
        return;
      }

      if (apiErr.status !== null && apiErr.status < 500) {
        idempotencyKeyRef.current = null;
      }

      dispatch(
        pushToast({
          variant: 'error',
          title: 'Checkout unavailable',
          description: apiErr.message,
        })
      );
    }
  };

  const handleMessageSellerClick = async () => {
    if (!user) {
      navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }

    if (isStartingChat) return;

    try {
      const res = await startConversation({ listingId: listing.id }).unwrap();
      navigate(
        `/account/messages?conversationId=${encodeURIComponent(res.data.conversation.id)}`
      );
    } catch (err: unknown) {
      const apiErr = parseApiError(
        err,
        'Could not start a conversation with this seller.'
      );
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Chat unavailable',
          description: apiErr.message,
        })
      );
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await deleteListing(listing.id).unwrap();
      setIsDeleteModalOpen(false);
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Listing deleted',
          description: `"${listing.title}" has been removed.`,
        })
      );
      navigate('/discover', { replace: true });
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Could not delete this listing.');
      setIsDeleteModalOpen(false);
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Delete failed',
          description: apiErr.message,
        })
      );
    }
  };

  
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#b6b3ac] transition hover:text-[#d6b685]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Discover</span>
        </Link>
      </div>

      {!isAvailable && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <Lock className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            {listing.status === 'RESERVED'
              ? 'This item is currently reserved by another buyer and unavailable for purchase.'
              : 'This item has already been sold.'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Image Gallery */}
        <div className="lg:col-span-7">
          <div className="relative aspect-[4/3.6] w-full overflow-hidden rounded-3xl border border-[#26282e] bg-[#f4efe6]">
            <SafeImage
              src={activeImageUrl}
              alt={listing.title}
              className="h-full w-full object-cover"
            />

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImage}
                  aria-label="Previous photo"
                  className="absolute top-1/2 left-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-[#151619]/80 text-[#f5f3ef] backdrop-blur transition hover:bg-[#151619]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextImage}
                  aria-label="Next photo"
                  className="absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-[#151619]/80 text-[#f5f3ef] backdrop-blur transition hover:bg-[#151619]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="absolute right-3 bottom-3 rounded-full bg-[#151619]/85 px-3 py-1 text-xs font-medium text-[#f5f3ef] backdrop-blur">
                  {safeIndex + 1} / {images.length}
                </span>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`View photo ${idx + 1}`}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-[#1c1e22] transition ${
                    idx === safeIndex
                      ? 'border-[#d6b685]'
                      : 'border-[#26282e] opacity-70 hover:opacity-100'
                  }`}
                >
                  <SafeImage
                    src={imgUrl}
                    alt={`${listing.title} thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Info, Actions & Seller Card */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASSES[listing.status]}`}
            >
              {STATUS_LABELS[listing.status]}
            </span>
            <Link
              to={`/discover?category=${listing.category}`}
              className="rounded-full border border-[#2c2f36] bg-[#181a1f] px-2.5 py-0.5 text-xs font-medium text-[#d2cfc8] transition hover:border-[#d6b685]/60 hover:text-[#d6b685]"
            >
              {CATEGORY_LABELS[listing.category]}
            </Link>
            <span className="rounded-full border border-[#2c2f36] bg-[#181a1f] px-2.5 py-0.5 text-xs font-medium text-[#d2cfc8]">
              {CONDITION_LABELS[listing.condition]}
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#f5f3ef] sm:text-3xl">
              {listing.title}
            </h1>
            <div className="mt-3 flex items-baseline justify-between gap-4">
              <p className="text-3xl font-bold text-[#d6b685]">
                {formatPriceCents(listing.priceCents)}
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#b6b3ac]">
                <Clock className="h-3.5 w-3.5" />
                Posted {formatRelativeDate(listing.createdAt)}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#26282e] bg-[#151619] p-5">
            {isOwner ? (
              <div className="space-y-3">
                <p className="text-xs font-semibold tracking-wider text-[#b6b3ac] uppercase">
                  Manage your listing
                </p>

                <div className="grid grid-cols-2 gap-3">
                  {isAvailable ? (
                    <Link
                      to={`/listings/${listing.id}/edit`}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-4 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
                    >
                      <Pencil className="h-4 w-4" />
                      <span>Edit Listing</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex h-11 cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-[#26282e] px-4 text-sm font-semibold text-[#8b8882]"
                    >
                      <Pencil className="h-4 w-4" />
                      <span>Edit Listing</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => setIsDeleteModalOpen(true)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:border-[#2c2f36] disabled:bg-[#1b1d22] disabled:text-[#7e7b75]"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete</span>
                  </button>
                </div>

                {!isAvailable && (
                  <p className="text-xs text-[#b6b3ac]">
                    Editing and deleting are locked while a listing is{' '}
                    {listing.status.toLowerCase()}.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={!isAvailable || isReserving}
                  onClick={() => void handleBuyNowClick()}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#d6b685] text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:cursor-not-allowed disabled:bg-[#26282e] disabled:text-[#8b8882]"
                >
                  {isReserving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Reserving item...</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      <span>
                        {isAvailable
                          ? `Buy Now · ${formatPriceCents(listing.priceCents)}`
                          : `Unavailable (${STATUS_LABELS[listing.status]})`}
                      </span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={!isAvailable || isReserving || isStartingChat}
                    onClick={() => void handleMessageSellerClick()}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#363941] bg-[#1c1e22] px-4 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isStartingChat ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-[#d6b685]" />
                        <span>Opening chat...</span>
                      </>
                    ) : (
                      <>
                        <MessageSquare className="h-4 w-4 text-[#d6b685]" />
                        <span>Message Seller</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isTogglingFav}
                    onClick={handleFavoriteClick}
                    aria-pressed={listing.isFavorited}
                    className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium transition ${
                      listing.isFavorited
                        ? 'border-[#d6b685]/60 bg-[#24201a] text-[#d6b685]'
                        : 'border-[#363941] bg-[#1c1e22] text-[#f5f3ef] hover:border-[#d6b685]/60'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        listing.isFavorited
                          ? 'fill-[#d6b685] text-[#d6b685]'
                          : ''
                      }`}
                    />
                    <span>{listing.isFavorited ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#26282e] bg-[#151619] p-5">
            <h2 className="text-sm font-semibold text-[#f5f3ef]">
              Description
            </h2>
            <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[#d2cfc8]">
              {listing.description}
            </p>
          </div>

          <Link
            to={`/users/${listing.seller.username}`}
            className="group flex items-center justify-between gap-4 rounded-2xl border border-[#26282e] bg-[#151619] p-5 transition hover:border-[#d6b685]/50"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <Avatar
                src={listing.seller.avatarUrl}
                firstName={listing.seller.firstName}
                lastName={listing.seller.lastName}
                username={listing.seller.username}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#f5f3ef] group-hover:text-[#d6b685]">
                  {listing.seller.firstName} {listing.seller.lastName}
                </p>
                <p className="truncate text-xs text-[#b6b3ac]">
                  @{listing.seller.username}
                </p>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-[#d2cfc8]">
                  <Star className="h-3.5 w-3.5 fill-[#d6b685] text-[#d6b685]" />
                  {listing.seller.ratingsCount > 0 ? (
                    <span>
                      {listing.seller.averageRating.toFixed(1)} (
                      {listing.seller.ratingsCount}{' '}
                      {listing.seller.ratingsCount === 1 ? 'review' : 'reviews'}
                      )
                    </span>
                  ) : (
                    <span className="text-[#9c9992]">No reviews yet</span>
                  )}
                </div>
              </div>
            </div>

            <span className="shrink-0 text-xs font-medium text-[#d6b685]">
              View profile →
            </span>
          </Link>
        </div>
      </div>

      <DeleteListingModal
        isOpen={isDeleteModalOpen}
        listingTitle={listing.title}
        isDeleting={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setIsDeleteModalOpen(false)}
      />
    </div>
  );
}