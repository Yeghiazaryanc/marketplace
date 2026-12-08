import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../app/hooks';
import { ListingForm } from '../features/listings/ListingForm';
import { useCreateListingMutation } from '../features/listings/listingsApi';
import type { CreateListingPayload } from '../features/listings/listingTypes';
import { pushToast } from '../shared/toast/toastSlice';

export function SellPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [createListing, { isLoading }] = useCreateListingMutation();

  const handleCreate = async (payload: CreateListingPayload) => {
    const res = await createListing(payload).unwrap();
    dispatch(
      pushToast({
        variant: 'success',
        title: 'Listing published',
        description: `"${res.data.listing.title}" is now live on Swaply.`,
      })
    );
    navigate(`/listings/${res.data.listing.id}`, { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-5">
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#b6b3ac] transition hover:text-[#d6b685]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Discover</span>
        </Link>
      </div>

      <ListingForm
        mode="create"
        isSubmitting={isLoading}
        onSubmitPayload={handleCreate}
        onCancel={() => navigate(-1)}
      />
    </div>
  );
}