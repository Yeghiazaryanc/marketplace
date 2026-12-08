import {
  AlertCircle,
  ExternalLink,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import {
  computeListingStatusCounts,
  filterMyListingsByStatus,
  getListingLockTooltip,
  isListingMutationLocked,
  type MyListingStatusFilter,
} from '../features/account/accountUtils';
import { DeleteListingModal } from '../features/listings/DeleteListingModal';
import {
  useDeleteListingMutation,
  useGetMyListingsQuery,
} from '../features/listings/listingsApi';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  STATUS_LABELS,
  type ListingItem,
  type ListingStatus,
} from '../features/listings/listingTypes';
import { SafeImage } from '../shared/components/SafeImage';
import { pushToast } from '../shared/toast/toastSlice';
import { parseApiError } from '../shared/utils/apiError';
import { formatPriceCents } from '../shared/utils/formatPriceCents';

const STATUS_TABS: Array<{ key: MyListingStatusFilter; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'AVAILABLE', label: 'Available' },
  { key: 'RESERVED', label: 'Reserved' },
  { key: 'SOLD', label: 'Sold' },
];

const STATUS_BADGE_CLASSES: Record<ListingStatus, string> = {
  AVAILABLE: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  RESERVED: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  SOLD: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
};

export function AccountListingsPage() {
  const dispatch = useAppDispatch();
  const [statusFilter, setStatusFilter] =
    useState<MyListingStatusFilter>('ALL');
  const [pendingDelete, setPendingDelete] = useState<ListingItem | null>(null);

  const { data, isLoading, isError, isFetching, refetch } =
    useGetMyListingsQuery({ page: 1, limit: 50 });
  const [deleteListing, { isLoading: isDeleting }] = useDeleteListingMutation();

  const allItems = data?.data.items ?? [];
  const counts = useMemo(
    () => computeListingStatusCounts(allItems),
    [allItems]
  );
  const filteredItems = useMemo(
    () => filterMyListingsByStatus(allItems, statusFilter),
    [allItems, statusFilter]
  );

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteListing(pendingDelete.id).unwrap();
      dispatch(
        pushToast({
          variant: 'success',
          title: 'Listing deleted',
          description: `"${pendingDelete.title}" has been removed.`,
        })
      );
      setPendingDelete(null);
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Could not delete this listing.');
      setPendingDelete(null);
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
    <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 sm:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#22242a] pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#f5f3ef]">
            My listings
          </h1>
          <p className="mt-1 text-sm text-[#b6b3ac]">
            Manage your active, reserved, and sold marketplace items.
          </p>
        </div>

        <Link
          to="/sell"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-4 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
        >
          <Plus className="h-4 w-4" />
          <span>New Listing</span>
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter listings by status"
        className="mt-5 flex flex-wrap gap-2"
      >
        {STATUS_TABS.map((tab) => {
          const isActive = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                isActive
                  ? 'border-[#d6b685]/60 bg-[#24201a] text-[#d6b685]'
                  : 'border-[#26282e] bg-[#181a1f] text-[#d2cfc8] hover:border-[#363941]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] ${
                  isActive
                    ? 'bg-[#d6b685] text-[#141414]'
                    : 'bg-[#23262d] text-[#b6b3ac]'
                }`}
              >
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-2xl border border-[#22242a] bg-[#181a1f]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2c2f36] bg-[#181a1f] px-6 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-rose-400" />
            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              Unable to load your listings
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
        ) : allItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#22242a] bg-[#181a1f] px-6 py-14 text-center">
            <Package className="h-8 w-8 text-[#d6b685]" />
            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              No listings yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-[#b6b3ac]">
              Turn unused items into cash by publishing your first listing.
            </p>
            <Link
              to="/sell"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
            >
              <Plus className="h-4 w-4" />
              <span>Create your first listing</span>
            </Link>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-[#22242a] bg-[#181a1f] px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#f5f3ef]">
              No {statusFilter.toLowerCase()} listings
            </p>
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className="mt-3 text-xs font-semibold text-[#d6b685] hover:underline"
            >
              Show all listings
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredItems.map((listing) => {
              const locked = isListingMutationLocked(listing.status);
              const lockTooltip = getListingLockTooltip(listing.status);

              return (
                <article
                  key={listing.id}
                  className="flex flex-col gap-4 rounded-2xl border border-[#26282e] bg-[#181a1f] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <Link
                      to={`/listings/${listing.id}`}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#2c2f36] bg-[#f4efe6]"
                    >
                      <SafeImage
                        src={listing.images[0] ?? null}
                        alt={listing.title}
                        className="h-full w-full object-cover"
                      />
                    </Link>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASSES[listing.status]}`}
                        >
                          {STATUS_LABELS[listing.status]}
                        </span>
                        <span className="text-xs text-[#b6b3ac]">
                          {CATEGORY_LABELS[listing.category]} ·{' '}
                          {CONDITION_LABELS[listing.condition]}
                        </span>
                      </div>
                      <Link
                        to={`/listings/${listing.id}`}
                        className="mt-1 block truncate text-sm font-semibold text-[#f5f3ef] transition hover:text-[#d6b685]"
                      >
                        {listing.title}
                      </Link>
                      <p className="mt-0.5 text-sm font-bold text-[#d6b685]">
                        {formatPriceCents(listing.priceCents)}
                      </p>
                      {lockTooltip && (
                        <p className="mt-1 text-[11px] text-[#9c9992]">
                          {lockTooltip}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Link
                      to={`/listings/${listing.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#363941] bg-[#1c1e22] px-3 text-xs font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>View</span>
                    </Link>

                    {locked ? (
                      <button
                        type="button"
                        disabled
                        title={lockTooltip}
                        className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-xl border border-[#26282e] bg-[#141519] px-3 text-xs font-medium text-[#7e7b75]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                    ) : (
                      <Link
                        to={`/listings/${listing.id}/edit`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#363941] bg-[#1c1e22] px-3 text-xs font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 hover:text-[#d6b685]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      disabled={locked}
                      title={lockTooltip}
                      onClick={() => setPendingDelete(listing)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:border-[#26282e] disabled:bg-[#141519] disabled:text-[#7e7b75]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <DeleteListingModal
        isOpen={pendingDelete !== null}
        listingTitle={pendingDelete?.title ?? ''}
        isDeleting={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}