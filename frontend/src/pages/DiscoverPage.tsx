import {
    AlertCircle,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    Search,
    SlidersHorizontal,
    X,
    Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    ListingCard,
    ListingCardSkeleton,
} from '../features/listings/ListingCard';
import { useGetListingsQuery } from '../features/listings/listingsApi';
import {
    CATEGORY_LABELS,
    CONDITION_LABELS,
    LISTING_CATEGORIES,
    LISTING_CONDITIONS,
    LISTING_SORTS,
    SORT_LABELS,
    type ListingCategory,
    type ListingCondition,
    type ListingSort,
} from '../features/listings/listingTypes';
import {
    buildDiscoverSearchParams,
    countActiveDiscoverFilters,
    DEFAULT_DISCOVER_FILTERS,
    discoverFiltersToApiQuery,
    dollarsToCents,
    parseDiscoverSearchParams,
    type DiscoverFilterState,
} from '../features/listings/listingUtils';
import { useConcierge } from '../features/ai/ConciergeContext';

const PAGE_LIMIT = 12;

export function DiscoverPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

    const { openConcierge } = useConcierge();

    const filters = useMemo(
        () => parseDiscoverSearchParams(searchParams),
        [searchParams],
    );

    // Local controlled inputs for debounced text/price typing
    const [searchInput, setSearchInput] = useState(filters.q);
    const [minPriceInput, setMinPriceInput] = useState(filters.minPrice);
    const [maxPriceInput, setMaxPriceInput] = useState(filters.maxPrice);

    // Sync local inputs when URL changes externally (e.g., Navbar search or Back button)
    useEffect(() => {
        setSearchInput(filters.q);
    }, [filters.q]);

    useEffect(() => {
        setMinPriceInput(filters.minPrice);
    }, [filters.minPrice]);

    useEffect(() => {
        setMaxPriceInput(filters.maxPrice);
    }, [filters.maxPrice]);

    const updateUrlFilters = (
        patch: Partial<DiscoverFilterState>,
        resetPage = true,
    ) => {
        const nextState: DiscoverFilterState = {
            ...filters,
            ...patch,
            page: resetPage ? 1 : (patch.page ?? filters.page),
        };
        setSearchParams(buildDiscoverSearchParams(nextState), {
            replace: true,
        });
    };

    // 350ms debounce for search query
    useEffect(() => {
        const trimmed = searchInput.trim();
        if (trimmed === filters.q) return;

        const timer = window.setTimeout(() => {
            updateUrlFilters({ q: trimmed }, true);
        }, 350);

        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchInput]);

    // 400ms debounce for min/max price inputs (only commit when empty or valid dollar value)
    useEffect(() => {
        const trimmedMin = minPriceInput.trim();
        const trimmedMax = maxPriceInput.trim();
        if (
            trimmedMin === filters.minPrice &&
            trimmedMax === filters.maxPrice
        ) {
            return;
        }

        const minValid =
            trimmedMin === '' || dollarsToCents(trimmedMin) !== null;
        const maxValid =
            trimmedMax === '' || dollarsToCents(trimmedMax) !== null;
        if (!minValid || !maxValid) return;

        const minCents = dollarsToCents(trimmedMin);
        const maxCents = dollarsToCents(trimmedMax);
        if (minCents !== null && maxCents !== null && minCents > maxCents)
            return;

        const timer = window.setTimeout(() => {
            updateUrlFilters(
                { minPrice: trimmedMin, maxPrice: trimmedMax },
                true,
            );
        }, 400);

        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [minPriceInput, maxPriceInput]);

    const priceRangeWarning = useMemo(() => {
        const minTrim = minPriceInput.trim();
        const maxTrim = maxPriceInput.trim();
        if (minTrim && dollarsToCents(minTrim) === null) {
            return 'Min price must be a valid amount (e.g. 25 or 25.50)';
        }
        if (maxTrim && dollarsToCents(maxTrim) === null) {
            return 'Max price must be a valid amount (e.g. 500)';
        }
        const minCents = dollarsToCents(minTrim);
        const maxCents = dollarsToCents(maxTrim);
        if (minCents !== null && maxCents !== null && minCents > maxCents) {
            return 'Min price cannot be greater than max price';
        }
        return null;
    }, [minPriceInput, maxPriceInput]);

    const apiQuery = useMemo(
        () => discoverFiltersToApiQuery(filters, PAGE_LIMIT),
        [filters],
    );

    const { data, isLoading, isFetching, isError, refetch } =
        useGetListingsQuery(apiQuery);

    const items = data?.data.items ?? [];
    const meta = data?.data.meta;
    const activeFilterCount = countActiveDiscoverFilters(filters);

    const handleClearAll = () => {
        setSearchInput('');
        setMinPriceInput('');
        setMaxPriceInput('');
        setSearchParams(buildDiscoverSearchParams(DEFAULT_DISCOVER_FILTERS), {
            replace: true,
        });
    };

    const handlePageChange = (nextPage: number) => {
        updateUrlFilters({ page: nextPage }, false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const renderFilterControls = () => (
        <div className="space-y-5">
            {/* Category */}
            <div>
                <label
                    htmlFor="filter-category"
                    className="block text-xs font-semibold tracking-wider text-[#b6b3ac] uppercase"
                >
                    Category
                </label>
                <select
                    id="filter-category"
                    value={filters.category}
                    onChange={(e) =>
                        updateUrlFilters(
                            {
                                category: e.target.value as
                                    | ListingCategory
                                    | '',
                            },
                            true,
                        )
                    }
                    className="mt-2 h-10 w-full rounded-xl border border-[#2c2f36] bg-[#181a1f] px-3 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none"
                >
                    <option value="">All categories</option>
                    {LISTING_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                            {CATEGORY_LABELS[cat]}
                        </option>
                    ))}
                </select>
            </div>

            {/* Condition */}
            <div>
                <label
                    htmlFor="filter-condition"
                    className="block text-xs font-semibold tracking-wider text-[#b6b3ac] uppercase"
                >
                    Condition
                </label>
                <select
                    id="filter-condition"
                    value={filters.condition}
                    onChange={(e) =>
                        updateUrlFilters(
                            {
                                condition: e.target.value as
                                    | ListingCondition
                                    | '',
                            },
                            true,
                        )
                    }
                    className="mt-2 h-10 w-full rounded-xl border border-[#2c2f36] bg-[#181a1f] px-3 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none"
                >
                    <option value="">Any condition</option>
                    {LISTING_CONDITIONS.map((cond) => (
                        <option key={cond} value={cond}>
                            {CONDITION_LABELS[cond]}
                        </option>
                    ))}
                </select>
            </div>

            {/* Price Range */}
            <div>
                <span className="block text-xs font-semibold tracking-wider text-[#b6b3ac] uppercase">
                    Price range (USD)
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                    <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-[#8b8882]">
                            $
                        </span>
                        <input
                            type="text"
                            inputMode="decimal"
                            aria-label="Minimum price in USD"
                            placeholder="Min"
                            value={minPriceInput}
                            onChange={(e) => setMinPriceInput(e.target.value)}
                            className="h-10 w-full rounded-xl border border-[#2c2f36] bg-[#181a1f] pr-2.5 pl-6 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none"
                        />
                    </div>
                    <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-[#8b8882]">
                            $
                        </span>
                        <input
                            type="text"
                            inputMode="decimal"
                            aria-label="Maximum price in USD"
                            placeholder="Max"
                            value={maxPriceInput}
                            onChange={(e) => setMaxPriceInput(e.target.value)}
                            className="h-10 w-full rounded-xl border border-[#2c2f36] bg-[#181a1f] pr-2.5 pl-6 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none"
                        />
                    </div>
                </div>
                {priceRangeWarning && (
                    <p className="mt-1.5 text-xs text-rose-400">
                        {priceRangeWarning}
                    </p>
                )}
            </div>

            {activeFilterCount > 0 && (
                <button
                    type="button"
                    onClick={handleClearAll}
                    className="w-full rounded-xl border border-[#363941] bg-[#1c1e22] py-2.5 text-xs font-semibold text-[#e5e2dc] transition hover:border-[#d6b685]/60 hover:text-[#d6b685]"
                >
                    Clear all filters ({activeFilterCount})
                </button>
            )}
        </div>
    );

    return (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            {/* Header + Search + Sort Bar */}
            <div className="flex flex-col gap-4 border-b border-[#22242a] pb-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-[#f5f3ef] sm:text-3xl">
                            Discover
                        </h1>
                        <p className="mt-1 text-sm text-[#b6b3ac]">
                            {meta
                                ? `${meta.total} available ${meta.total === 1 ? 'listing' : 'listings'} found`
                                : 'Explore curated pre-owned items from verified sellers.'}
                        </p>
                        <button
                            type="button"
                            onClick={() =>
                                openConcierge(searchInput.trim() || undefined)
                            }
                            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#d6b685]/45 bg-[#24201a] px-4 text-xs font-semibold text-[#d6b685] transition hover:border-[#d6b685] hover:bg-[#2d271f]"
                        >
                            <Sparkles className="h-4 w-4" />
                            <span>✨ Ask AI</span>
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {/* Mobile Filter Trigger */}
                        <button
                            type="button"
                            onClick={() => setIsMobileFiltersOpen(true)}
                            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2c2f36] bg-[#151619] px-3.5 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 md:hidden"
                        >
                            <SlidersHorizontal className="h-4 w-4 text-[#d6b685]" />
                            <span>Filters</span>
                            {activeFilterCount > 0 && (
                                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d6b685] px-1.5 text-[11px] font-bold text-[#141414]">
                                    {activeFilterCount}
                                </span>
                            )}
                        </button>

                        {/* Sort Select */}
                        <div className="flex items-center gap-2">
                            <label
                                htmlFor="discover-sort"
                                className="hidden text-xs font-medium text-[#b6b3ac] sm:inline"
                            >
                                Sort by
                            </label>
                            <select
                                id="discover-sort"
                                value={filters.sort}
                                onChange={(e) =>
                                    updateUrlFilters(
                                        { sort: e.target.value as ListingSort },
                                        true,
                                    )
                                }
                                className="h-10 rounded-xl border border-[#2c2f36] bg-[#151619] px-3 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none"
                            >
                                {LISTING_SORTS.map((sortOption) => (
                                    <option key={sortOption} value={sortOption}>
                                        {SORT_LABELS[sortOption]}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="relative max-w-xl">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9c9992]" />
                    <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search by keyword, model, or description..."
                        aria-label="Filter listings by keyword"
                        className="h-11 w-full rounded-xl border border-[#2c2f36] bg-[#151619] pr-10 pl-10 text-sm text-[#f5f3ef] placeholder-[#8b8882] transition focus:border-[#d6b685] focus:outline-none"
                    />
                    {searchInput && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchInput('');
                                updateUrlFilters({ q: '' }, true);
                            }}
                            aria-label="Clear search query"
                            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#8b8882] hover:text-[#f5f3ef]"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                {/* Active Filter Chips */}
                {activeFilterCount > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        {filters.q && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6b685]/40 bg-[#24201a] px-3 py-1 text-xs font-medium text-[#f5f3ef]">
                                Search: “{filters.q}”
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchInput('');
                                        updateUrlFilters({ q: '' }, true);
                                    }}
                                    aria-label="Remove search filter"
                                    className="text-[#d6b685] hover:text-white"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </span>
                        )}
                        {filters.category && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6b685]/40 bg-[#24201a] px-3 py-1 text-xs font-medium text-[#f5f3ef]">
                                {CATEGORY_LABELS[filters.category]}
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateUrlFilters({ category: '' }, true)
                                    }
                                    aria-label="Remove category filter"
                                    className="text-[#d6b685] hover:text-white"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </span>
                        )}
                        {filters.condition && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6b685]/40 bg-[#24201a] px-3 py-1 text-xs font-medium text-[#f5f3ef]">
                                {CONDITION_LABELS[filters.condition]}
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateUrlFilters(
                                            { condition: '' },
                                            true,
                                        )
                                    }
                                    aria-label="Remove condition filter"
                                    className="text-[#d6b685] hover:text-white"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </span>
                        )}
                        {filters.minPrice && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6b685]/40 bg-[#24201a] px-3 py-1 text-xs font-medium text-[#f5f3ef]">
                                Min: ${filters.minPrice}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMinPriceInput('');
                                        updateUrlFilters(
                                            { minPrice: '' },
                                            true,
                                        );
                                    }}
                                    aria-label="Remove minimum price filter"
                                    className="text-[#d6b685] hover:text-white"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </span>
                        )}
                        {filters.maxPrice && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6b685]/40 bg-[#24201a] px-3 py-1 text-xs font-medium text-[#f5f3ef]">
                                Max: ${filters.maxPrice}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMaxPriceInput('');
                                        updateUrlFilters(
                                            { maxPrice: '' },
                                            true,
                                        );
                                    }}
                                    aria-label="Remove maximum price filter"
                                    className="text-[#d6b685] hover:text-white"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={handleClearAll}
                            className="px-2 py-1 text-xs font-medium text-[#d6b685] hover:underline"
                        >
                            Clear all filters
                        </button>
                    </div>
                )}
            </div>

            {/* Main Content Grid (Sidebar + Results) */}
            <div className="mt-7 grid grid-cols-1 gap-8 md:grid-cols-[240px_1fr]">
                {/* Desktop Sidebar */}
                <aside className="hidden md:block">
                    <div className="sticky top-24 rounded-2xl border border-[#26282e] bg-[#151619] p-5">
                        <h2 className="mb-4 text-sm font-semibold text-[#f5f3ef]">
                            Filters
                        </h2>
                        {renderFilterControls()}
                    </div>
                </aside>

                {/* Results Column */}
                <div className="min-w-0">
                    {isLoading ? (
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {Array.from({ length: 8 }).map((_, idx) => (
                                <ListingCardSkeleton key={idx} />
                            ))}
                        </div>
                    ) : isError ? (
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2c2f36] bg-[#151619] px-6 py-16 text-center">
                            <AlertCircle className="h-8 w-8 text-rose-400" />
                            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
                                Unable to load catalog
                            </h2>
                            <p className="mt-1 max-w-md text-sm text-[#b6b3ac]">
                                Something went wrong while fetching listings.
                                Please try again.
                            </p>
                            <button
                                type="button"
                                disabled={isFetching}
                                onClick={() => void refetch()}
                                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#d6b685] px-4 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:opacity-60"
                            >
                                <RefreshCw
                                    className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
                                />
                                <span>Retry</span>
                            </button>
                        </div>
                    ) : items.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#26282e] bg-[#151619] px-6 py-16 text-center">
                            <Search className="h-8 w-8 text-[#d6b685]" />
                            <h2 className="mt-3 text-base font-semibold text-[#f5f3ef]">
                                No listings match your filters
                            </h2>
                            <p className="mt-1 max-w-md text-sm text-[#b6b3ac]">
                                Try broadening your price range, clearing a
                                keyword, or browsing all categories.
                            </p>
                            {activeFilterCount > 0 && (
                                <button
                                    type="button"
                                    onClick={handleClearAll}
                                    className="mt-5 rounded-xl bg-[#d6b685] px-5 py-2.5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
                                >
                                    Reset filters
                                </button>
                            )}
                        </div>
                    ) : (
                        <>
                            <div
                                className={`grid grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
                                    isFetching ? 'opacity-70' : 'opacity-100'
                                }`}
                            >
                                {items.map((listing) => (
                                    <ListingCard
                                        key={listing.id}
                                        listing={listing}
                                    />
                                ))}
                            </div>

                            {/* Pagination */}
                            {meta && meta.totalPages > 1 && (
                                <nav
                                    aria-label="Pagination"
                                    className="mt-10 flex items-center justify-between gap-4 border-t border-[#22242a] pt-6"
                                >
                                    <button
                                        type="button"
                                        disabled={meta.page <= 1 || isFetching}
                                        onClick={() =>
                                            handlePageChange(meta.page - 1)
                                        }
                                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2c2f36] bg-[#151619] px-4 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                        <span>Previous</span>
                                    </button>

                                    <span className="text-sm font-medium text-[#b6b3ac]">
                                        Page{' '}
                                        <span className="text-[#f5f3ef]">
                                            {meta.page}
                                        </span>{' '}
                                        of{' '}
                                        <span className="text-[#f5f3ef]">
                                            {meta.totalPages}
                                        </span>
                                    </span>

                                    <button
                                        type="button"
                                        disabled={
                                            meta.page >= meta.totalPages ||
                                            isFetching
                                        }
                                        onClick={() =>
                                            handlePageChange(meta.page + 1)
                                        }
                                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2c2f36] bg-[#151619] px-4 text-sm font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 disabled:cursor-not-allowed disabled:opacity-40"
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

            {/* Mobile Filters Slide-Over Drawer */}
            {isMobileFiltersOpen && (
                <div className="fixed inset-0 z-50 md:hidden">
                    <div
                        onClick={() => setIsMobileFiltersOpen(false)}
                        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
                    />
                    <div className="fixed top-0 right-0 flex h-full w-80 max-w-[85vw] flex-col border-l border-[#26282e] bg-[#121316] p-5 shadow-2xl">
                        <div className="flex items-center justify-between border-b border-[#22242a] pb-4">
                            <h2 className="text-base font-semibold text-[#f5f3ef]">
                                Filters
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsMobileFiltersOpen(false)}
                                aria-label="Close filters"
                                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1c1e22] text-[#b6b3ac]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="mt-5 flex-1 overflow-y-auto">
                            {renderFilterControls()}
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsMobileFiltersOpen(false)}
                            className="mt-4 h-11 w-full rounded-xl bg-[#d6b685] text-sm font-semibold text-[#141414]"
                        >
                            Show results
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
