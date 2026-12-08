import {
  Calendar,
  Package,
  Pencil,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '../../shared/components/Avatar';
import { SafeImage } from '../../shared/components/SafeImage';
import { formatPriceCents } from '../../shared/utils/formatPriceCents';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
} from '../listings/listingTypes';
import { formatRelativeDate } from '../listings/listingUtils';
import type { PublicProfileData } from './accountTypes';
import { formatMemberSince } from './accountUtils';

interface ProfileViewProps {
  profile: PublicProfileData;
  isOwnProfile: boolean;
}

export function ProfileView({ profile, isOwnProfile }: ProfileViewProps) {
  const { user, stats, activeListings, reviews } = profile;
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  const memberSince = formatMemberSince(user.createdAt);

  return (
    <div className="space-y-6">
      {/* Header Banner + Identity + Stats */}
      <section className="overflow-hidden rounded-3xl border border-[#26282e] bg-[#151619]">
        <div className="h-32 w-full bg-gradient-to-r from-[#24201a] via-[#1c1e22] to-[#2c251c] sm:h-40" />

        <div className="px-6 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col justify-between gap-4 sm:-mt-14 sm:flex-row sm:items-end">
            <div className="flex items-end gap-4">
              <Avatar
                src={user.avatarUrl}
                firstName={user.firstName}
                lastName={user.lastName}
                username={user.username}
                size="xl"
                className="ring-4 ring-[#151619]"
              />
              <div className="pb-1">
                <h1 className="text-xl font-bold tracking-tight text-[#f5f3ef] sm:text-2xl">
                  {fullName}
                </h1>
                <p className="text-sm text-[#b6b3ac]">@{user.username}</p>
              </div>
            </div>

            {isOwnProfile && (
              <Link
                to="/account/settings"
                className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#363941] bg-[#1c1e22] px-4 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 hover:text-[#d6b685] sm:self-auto"
              >
                <Pencil className="h-4 w-4" />
                <span>Edit profile</span>
              </Link>
            )}
          </div>

          {memberSince && (
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#b6b3ac]">
              <Calendar className="h-3.5 w-3.5 text-[#d6b685]" />
              <span>Member since {memberSince}</span>
            </p>
          )}

          {/* Bio */}
          <div className="mt-4 rounded-2xl border border-[#22242a] bg-[#181a1f] px-4 py-3.5">
            <p className="text-xs font-semibold tracking-wider text-[#9c9992] uppercase">
              Bio
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#d2cfc8]">
              {user.bio && user.bio.trim().length > 0
                ? user.bio
                : isOwnProfile
                  ? 'Add a short bio in Settings so buyers and sellers know more about you.'
                  : 'This user has not added a bio yet.'}
            </p>
          </div>

          {/* Stats Strip */}
          <div className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#22242a] bg-[#181a1f] p-4 text-center">
              <p className="text-xl font-bold text-[#f5f3ef]">
                {stats.listingsCount}
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#b6b3ac]">
                Listings
              </p>
            </div>
            <div className="rounded-2xl border border-[#22242a] bg-[#181a1f] p-4 text-center">
              <p className="text-xl font-bold text-[#f5f3ef]">
                {stats.soldCount}
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#b6b3ac]">Sold</p>
            </div>
            <div className="rounded-2xl border border-[#22242a] bg-[#181a1f] p-4 text-center">
              <p className="inline-flex items-center justify-center gap-1 text-xl font-bold text-[#f5f3ef]">
                <Star className="h-4 w-4 fill-[#d6b685] text-[#d6b685]" />
                <span>
                  {stats.ratingsCount > 0
                    ? stats.averageRating.toFixed(1)
                    : '—'}
                </span>
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#b6b3ac]">
                {stats.ratingsCount}{' '}
                {stats.ratingsCount === 1 ? 'review' : 'reviews'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Active Listings Grid */}
      <section className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#f5f3ef]">
              Active listings
            </h2>
            <p className="mt-0.5 text-xs text-[#b6b3ac]">
              {activeListings.length}{' '}
              {activeListings.length === 1 ? 'item' : 'items'} currently
              available
            </p>
          </div>
          {isOwnProfile && (
            <Link
              to="/sell"
              className="rounded-xl bg-[#d6b685] px-4 py-2 text-xs font-semibold text-[#141414] transition hover:bg-[#e2c598]"
            >
              + New listing
            </Link>
          )}
        </div>

        {activeListings.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-[#22242a] bg-[#181a1f] px-6 py-10 text-center">
            <Package className="h-7 w-7 text-[#d6b685]" />
            <p className="mt-3 text-sm font-medium text-[#f5f3ef]">
              No active listings yet
            </p>
            <p className="mt-1 text-xs text-[#b6b3ac]">
              {isOwnProfile
                ? 'Publish your first item to start selling on Swaply.'
                : `${user.firstName} has no active items available right now.`}
            </p>
            {isOwnProfile && (
              <Link
                to="/sell"
                className="mt-4 rounded-xl bg-[#d6b685] px-4 py-2 text-xs font-semibold text-[#141414] transition hover:bg-[#e2c598]"
              >
                Create your first listing
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {activeListings.map((item) => (
              <Link
                key={item.id}
                to={`/listings/${item.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#26282e] bg-[#181a1f] transition hover:border-[#d6b685]/60"
              >
                <div className="aspect-[4/3.5] w-full overflow-hidden bg-[#f4efe6]">
                  <SafeImage
                    src={item.images[0] ?? null}
                    alt={item.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3.5">
                  <span className="text-[11px] font-medium text-[#b6b3ac]">
                    {CATEGORY_LABELS[item.category]} ·{' '}
                    {CONDITION_LABELS[item.condition]}
                  </span>
                  <h3 className="truncate text-sm font-semibold text-[#f5f3ef] group-hover:text-[#d6b685]">
                    {item.title}
                  </h3>
                  <p className="mt-auto pt-1 text-sm font-bold text-[#d6b685]">
                    {formatPriceCents(item.priceCents)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Reviews Section */}
      <section className="rounded-3xl border border-[#26282e] bg-[#151619] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#f5f3ef]">Reviews</h2>
            <p className="mt-0.5 text-xs text-[#b6b3ac]">
              Feedback from completed marketplace orders
            </p>
          </div>
        </div>

        {reviews.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-[#22242a] bg-[#181a1f] px-6 py-10 text-center">
            <ShoppingBag className="h-7 w-7 text-[#d6b685]" />
            <p className="mt-3 text-sm font-medium text-[#f5f3ef]">
              No reviews yet
            </p>
            <p className="mt-1 text-xs text-[#b6b3ac]">
              Reviews appear here once buyers complete an order.
            </p>
          </div>
        ) : (
          <div className="mt-5 divide-y divide-[#22242a]">
            {reviews.map((review) => (
              <article key={review.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to={`/users/${review.reviewer.username}`}
                    className="flex items-center gap-3 hover:opacity-90"
                  >
                    <Avatar
                      src={review.reviewer.avatarUrl}
                      firstName={review.reviewer.firstName}
                      lastName={review.reviewer.lastName}
                      username={review.reviewer.username}
                      size="sm"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#f5f3ef]">
                        {review.reviewer.firstName} {review.reviewer.lastName}
                      </p>
                      <p className="text-xs text-[#b6b3ac]">
                        @{review.reviewer.username} ·{' '}
                        {formatRelativeDate(review.createdAt)}
                      </p>
                    </div>
                  </Link>

                  <div
                    aria-label={`${review.rating} out of 5 stars`}
                    className="flex items-center gap-0.5"
                  >
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          idx < review.rating
                            ? 'fill-[#d6b685] text-[#d6b685]'
                            : 'text-[#363941]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {review.comment && (
                  <p className="mt-2.5 text-sm leading-relaxed text-[#d2cfc8]">
                    {review.comment}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}