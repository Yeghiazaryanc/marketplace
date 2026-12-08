import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetFavoritesQuery,
  useRemoveFavoriteOptimisticMutation,
} from '../features/account/favoritesApi';
import { ListingCardSkeleton } from '../features/listings/ListingCard';
import { CONDITION_LABELS } from '../features/listings/listingTypes';
import { SafeImage } from '../shared/components/SafeImage';
import { formatPriceCents } from '../shared/utils/formatPriceCents';

export function AccountFavoritesPage() {
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, isFetching, refetch } =
    useGetFavoritesQuery({ page, limit: 12 });
  const [removeFavorite] = useRemoveFavoriteOptimisticMutation();

  const items = data?.data.items ?? [];
  const meta = data?.data.meta;

  const handleRemove = (listingId: string) => {
    void removeFavorite(listingId);
  };

  return (
    <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 sm:p-8">
      <div className="border-b border-[#22242a] pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[#f5f3ef]">
          Favorites
        </h1>
        <p className="mt-1 text-sm text-[#b6b3ac]">
          {meta
            ? `${meta.total} saved ${meta.total === 1 ? 'item' : 'items'}`
            : 'Items you have saved for later.'}
        </p>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <ListingCardSkeleton key={idx} />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2c2f36] bg-[#181a1f] px-6 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-rose-400" />
            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              Could not load favorites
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
            <Heart className="h-8 w-8 text-[#d6b685]" />
            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              No favorites yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-[#b6b3ac]">
              Tap the heart icon on any listing to save it here for quick
              access.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {page > 1 && (
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-[#363941] bg-[#1c1e22] px-4 py-2.5 text-sm font-medium text-[#f5f3ef]"
                >
                  Previous page
                </button>
              )}
              <Link
                to="/discover"
                className="inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
              >
                <Compass className="h-4 w-4" />
                <span>Explore Discover</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((listing) => (
                <article key={listing.id} className="group flex flex-col">
                  <Link
                    to={`/listings/${listing.id}`}
                    className="relative aspect-[4/4.2] w-full overflow-hidden rounded-2xl border border-[#26282e] bg-[#f4efe6] transition group-hover:border-[#d6b685]/60"
                  >
                    <SafeImage
                      src={listing.images[0] ?? null}
                      alt={listing.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleRemove(listing.id);
                      }}
                      aria-label={`Remove ${listing.title} from favorites`}
                      className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#151619]/85 text-[#d6b685] backdrop-blur transition hover:scale-105 hover:bg-[#151619]"
                    >
                      <Heart className="h-4 w-4 fill-[#d6b685] text-[#d6b685]" />
                    </button>
                  </Link>

                  <div className="mt-3 flex flex-col gap-0.5 px-0.5">
                    <span className="text-xs font-medium text-[#b6b3ac]">
                      {CONDITION_LABELS[listing.condition]}
                    </span>
                    <Link
                      to={`/listings/${listing.id}`}
                      className="truncate text-sm font-medium text-[#f5f3ef] transition hover:text-[#d6b685]"
                    >
                      {listing.title}
                    </Link>
                    <span className="mt-0.5 text-sm font-semibold text-[#f5f3ef]">
                      {formatPriceCents(listing.priceCents)}
                    </span>
                  </div>
                </article>
              ))}
            </div>

            {meta && meta.totalPages > 1 && (
              <nav
                aria-label="Favorites pagination"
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
    </div>
  );
}