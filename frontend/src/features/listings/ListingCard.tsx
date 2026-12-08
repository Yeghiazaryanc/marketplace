import { Heart } from 'lucide-react';
import { type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import { SafeImage } from '../../shared/components/SafeImage';
import { formatPriceCents } from '../../shared/utils/formatPriceCents';
import { useToggleFavoriteMutation } from './listingsApi';
import { CONDITION_LABELS, type ListingItem } from './listingTypes';

interface ListingCardProps {
  listing: ListingItem;
}

export function ListingCard({ listing }: ListingCardProps) {
  const user = useAppSelector((state) => state.auth.user);
  const navigate = useNavigate();
  const location = useLocation();
  const [toggleFavorite, { isLoading }] = useToggleFavoriteMutation();

  const coverImage = listing.images[0] ?? null;

  const handleFavoriteClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (!user) {
      const returnTo = `${location.pathname}${location.search}`;
      navigate('/login', { state: { from: returnTo } });
      return;
    }

    if (isLoading) return;

    void toggleFavorite({
      listingId: listing.id,
      nextFavorited: !listing.isFavorited,
    });
  };

  return (
    <article className="group flex flex-col">
      <Link
        to={`/listings/${listing.id}`}
        className="relative aspect-[4/4.3] w-full overflow-hidden rounded-2xl border border-[#26282e] bg-[#f4efe6] transition duration-300 group-hover:border-[#d6b685]/60"
      >
        <SafeImage
          src={coverImage}
          alt={listing.title}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />

        <button
          type="button"
          onClick={handleFavoriteClick}
          aria-label={
            listing.isFavorited
              ? `Remove ${listing.title} from favorites`
              : `Save ${listing.title} to favorites`
          }
          aria-pressed={listing.isFavorited}
          className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#151619]/80 text-[#f5f3ef] backdrop-blur transition hover:scale-105 hover:border-[#d6b685]/60 hover:bg-[#151619]"
        >
          <Heart
            className={`h-4 w-4 transition ${
              listing.isFavorited
                ? 'fill-[#d6b685] text-[#d6b685]'
                : 'text-[#f5f3ef]'
            }`}
          />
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
  );
}

export function ListingCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col">
      <div className="aspect-[4/4.3] w-full animate-pulse rounded-2xl border border-[#26282e] bg-[#17191d]" />
      <div className="mt-3 flex flex-col gap-2 px-0.5">
        <div className="h-3 w-20 animate-pulse rounded bg-[#1f2127]" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-[#23262d]" />
        <div className="h-4 w-16 animate-pulse rounded bg-[#1f2127]" />
      </div>
    </div>
  );
}