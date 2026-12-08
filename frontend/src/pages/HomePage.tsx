import {
  AlertCircle,
  ArrowRight,
  Car,
  Dumbbell,
  Home as HomeIcon,
  LayoutGrid,
  Monitor,
  RefreshCw,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppSelector } from '../app/hooks';
import {
  ListingCard,
  ListingCardSkeleton,
} from '../features/listings/ListingCard';
import { useGetListingsQuery } from '../features/listings/listingsApi';
import type { ListingCategory } from '../features/listings/listingTypes';
import { useConcierge } from '../features/ai/ConciergeContext';

interface CategoryTile {
  label: string;
  category?: ListingCategory;
  icon: typeof Monitor;
}

const POPULAR_CATEGORIES: CategoryTile[] = [
  { label: 'Electronics', category: 'ELECTRONICS', icon: Monitor },
  { label: 'Fashion', category: 'FASHION', icon: Shirt },
  { label: 'Home & Living', category: 'HOME_LIVING', icon: HomeIcon },
  { label: 'Beauty', category: 'BEAUTY', icon: Sparkles },
  { label: 'Sports', category: 'SPORTS', icon: Dumbbell },
  { label: 'Vehicles', category: 'VEHICLES', icon: Car },
  { label: 'More', icon: LayoutGrid },
];

export function HomePage() {
  const user = useAppSelector((state) => state.auth.user);
  const navigate = useNavigate();
  const [heroQuery, setHeroQuery] = useState('');

  const { openConcierge } = useConcierge();

  const {
    data,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetListingsQuery({
    limit: 6,
    sort: 'newest',
  });

  const featuredListings = data?.data.items ?? [];

  const handleHeroSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = heroQuery.trim();
    if (trimmed) {
      navigate(`/discover?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/discover');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-[#26282e] bg-[#151619]">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-right bg-no-repeat opacity-55 sm:opacity-75"
          style={{
            backgroundImage: "url('/images/marketplace-hero.png')",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111215] via-[#111215]/90 to-[#111215]/25" />

        <div className="relative z-10 flex flex-col justify-between px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] text-[#d6b685] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d6b685]" />
              Buy. Sell. Find.
            </div>

            <h1 className="mt-4 text-4xl leading-[1.08] font-bold tracking-tight text-[#f5f3ef] sm:text-5xl lg:text-6xl">
              Find just
              <br />
              what you{' '}
              <span className="font-serif font-normal text-[#d6b685] italic">
                need.
              </span>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#c7c4bc] sm:text-base">
              Everyday favorites. Unexpected treasures. Great finds from people
              around you.
            </p>
          </div>

          {/* Hero Search Bar */}
          <form
            onSubmit={handleHeroSearch}
            className="mt-8 flex w-full flex-col gap-2 rounded-2xl border border-[#2f323a] bg-[#121317]/90 p-2 shadow-2xl backdrop-blur-md sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#b6b3ac]" />
              <input
                type="search"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder="Search for products, styles, or categories..."
                aria-label="Search for products"
                className="h-11 w-full bg-transparent pr-4 pl-11 text-sm text-[#f5f3ef] placeholder-[#9c9992] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-6 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
            >
              <Search className="h-4 w-4" />
              <span>Search</span>
            </button>

            <button
                type="button"
                onClick={() => openConcierge(heroQuery.trim() || undefined)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#d6b685]/50 bg-[#24201a] px-4 text-sm font-semibold text-[#d6b685] transition hover:border-[#d6b685] hover:bg-[#2d271f]"
              >
                <Sparkles className="h-4 w-4" />
                <span>✨ Ask AI</span>
              </button>
          </form>
        </div>
      </section>

      {/* Popular Categories */}
      <section className="mt-12">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-[#f5f3ef] sm:text-xl">
            Popular categories
          </h2>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d6b685] transition hover:text-[#e2c598]"
          >
            <span>Explore all</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-7">
          {POPULAR_CATEGORIES.map(({ label, category, icon: Icon }) => {
            const target = category
              ? `/discover?category=${category}`
              : '/discover';
            return (
              <Link
                key={label}
                to={target}
                className="group flex flex-col items-center gap-2.5 rounded-2xl border border-transparent p-3 transition hover:border-[#26282e] hover:bg-[#151619]"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#26282e] bg-[#181a1f] text-[#d6b685] transition group-hover:border-[#d6b685]/50 group-hover:bg-[#23201b]">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <span className="text-center text-xs font-medium text-[#d2cfc8] transition group-hover:text-[#f5f3ef]">
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Finds (Real API Data) */}
      <section className="mt-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#f5f3ef] sm:text-xl">
              Featured finds
            </h2>
            <p className="mt-1 text-sm text-[#b6b3ac]">
              A little inspiration for your next great find.
            </p>
          </div>
          <Link
            to="/discover"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[#d6b685] transition hover:text-[#e2c598]"
          >
            <span>See all</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {isLoading ? (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <ListingCardSkeleton key={index} />
            ))}
          </div>
        ) : isError ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-[#2c2f36] bg-[#151619] px-6 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-rose-400" />
            <h3 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              Unable to load featured finds
            </h3>
            <p className="mt-1 max-w-md text-sm text-[#b6b3ac]">
              We could not reach the marketplace catalog right now. Please try
              again.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-4 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
              />
              <span>Retry</span>
            </button>
          </div>
        ) : featuredListings.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-[#26282e] bg-[#151619] px-6 py-12 text-center">
            <ShoppingBag className="h-8 w-8 text-[#d6b685]" />
            <h3 className="mt-3 text-base font-semibold text-[#f5f3ef]">
              No active listings yet
            </h3>
            <p className="mt-1 max-w-md text-sm text-[#b6b3ac]">
              Be the first to publish an item or browse upcoming finds.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/discover"
                className="rounded-xl border border-[#363941] bg-[#1c1e22] px-4 py-2.5 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60"
              >
                Explore all
              </Link>
              <Link
                to="/sell"
                className="rounded-xl bg-[#d6b685] px-4 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
              >
                Start selling
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            {featuredListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </section>

      {/* Bottom CTA Banner */}
      <section className="mt-14 mb-6 flex flex-col items-start justify-between gap-5 rounded-3xl border border-[#26282e] bg-[#151619] px-6 py-7 sm:flex-row sm:items-center sm:px-8">
        <div className="flex items-center gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#2c2f36] bg-[#1c1e22] text-[#d6b685]">
            <ShoppingBag className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[#f5f3ef]">
              Your next great find starts here.
            </h3>
            <p className="mt-0.5 text-sm text-[#b6b3ac]">
              Make a little room. Find a little joy. Join Swaply.
            </p>
          </div>
        </div>

        <Link
          to={user ? '/sell' : '/register'}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#363941] bg-[#1c1e22] px-5 py-2.5 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 hover:text-[#d6b685]"
        >
          <span>{user ? 'Start selling' : 'Create an account'}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}