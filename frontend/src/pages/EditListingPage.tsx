import {
  AlertCircle,
  ArrowLeft,
  Lock,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { ListingForm } from '../features/listings/ListingForm';
import {
  useGetListingByIdQuery,
  useUpdateListingMutation,
} from '../features/listings/listingsApi';
import type { CreateListingPayload } from '../features/listings/listingTypes';
import { evaluateEditListingAccess } from '../features/listings/listingUtils';
import { pushToast } from '../shared/toast/toastSlice';
import { parseApiError } from '../shared/utils/apiError';

export function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);

  const { data, isLoading, isError, error, isFetching, refetch } =
    useGetListingByIdQuery(id ?? '', { skip: !id });
  const [updateListing, { isLoading: isUpdating }] = useUpdateListingMutation();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-[520px] animate-pulse rounded-3xl border border-[#26282e] bg-[#151619]" />
      </div>
    );
  }

  const parsedError = isError ? parseApiError(error) : null;
  if (!id || (isError && (parsedError?.status === 404 || parsedError?.status === 400))) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#26282e] bg-[#151619] p-10">
          <h1 className="text-2xl font-bold text-[#f5f3ef]">
            Listing not found
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">
            The listing you are trying to edit does not exist.
          </p>
          <Link
            to="/discover"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414]"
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
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#2c2f36] bg-[#151619] p-10">
          <AlertCircle className="mx-auto h-9 w-9 text-rose-400" />
          <h1 className="mt-4 text-xl font-bold text-[#f5f3ef]">
            Could not load listing
          </h1>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414]"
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
  const access = evaluateEditListingAccess(listing, user?.id);

  if (!access.allowed) {
    const isForbidden = access.reason === 'FORBIDDEN_NOT_OWNER';
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#2c2f36] bg-[#151619] p-10">
          <span
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${
              isForbidden
                ? 'bg-rose-500/15 text-rose-400'
                : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {isForbidden ? (
              <ShieldAlert className="h-6 w-6" />
            ) : (
              <Lock className="h-6 w-6" />
            )}
          </span>
          <h1 className="mt-5 text-2xl font-bold text-[#f5f3ef]">
            {isForbidden ? '403 — Access Denied' : 'Editing Locked'}
          </h1>
          <p className="mt-2 text-sm text-[#b6b3ac]">{access.message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={`/listings/${listing.id}`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Listing</span>
            </Link>
            <Link
              to="/discover"
              className="rounded-xl border border-[#363941] bg-[#1c1e22] px-5 py-2.5 text-sm font-medium text-[#f5f3ef]"
            >
              Explore Catalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleUpdate = async (payload: CreateListingPayload) => {
    const res = await updateListing({ id: listing.id, body: payload }).unwrap();
    dispatch(
      pushToast({
        variant: 'success',
        title: 'Listing updated',
        description: `Saved changes to "${res.data.listing.title}".`,
      })
    );
    navigate(`/listings/${listing.id}`, { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-5">
        <Link
          to={`/listings/${listing.id}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#b6b3ac] transition hover:text-[#d6b685]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Listing</span>
        </Link>
      </div>

      <ListingForm
        key={`${listing.id}-${listing.updatedAt}`}
        mode="edit"
        initialValues={{
          title: listing.title,
          description: listing.description,
          priceCents: listing.priceCents,
          category: listing.category,
          condition: listing.condition,
          images: listing.images,
        }}
        isSubmitting={isUpdating}
        onSubmitPayload={handleUpdate}
        onCancel={() => navigate(`/listings/${listing.id}`)}
      />
    </div>
  );
}