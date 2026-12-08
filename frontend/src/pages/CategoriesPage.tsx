import {
  ArrowRight,
  Bike,
  Car,
  Laptop,
  Package,
  Shirt,
  Sofa,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useConcierge } from '../features/ai/ConciergeContext';
import {
  CATEGORY_LABELS,
  LISTING_CATEGORIES,
  type ListingCategory,
} from '../features/listings/listingTypes';

interface CategoryMeta {
  description: string;
  examples: string;
  icon: LucideIcon;
}

const CATEGORY_META: Record<ListingCategory, CategoryMeta> = {
  ELECTRONICS: {
    description: 'Laptops, smartphones, headphones, cameras, and creator monitors.',
    examples: 'MacBooks · Headphones · Cameras',
    icon: Laptop,
  },
  FASHION: {
    description: 'Sneakers, leather outerwear, everyday bags, and polarized eyewear.',
    examples: 'Sneakers · Jackets · Tote Bags',
    icon: Shirt,
  },
  HOME_LIVING: {
    description: 'Ceramic decor, espresso machines, lounge chairs, and studio lighting.',
    examples: 'Furniture · Coffee Gear · Lighting',
    icon: Sofa,
  },
  BEAUTY: {
    description: 'Sealed skincare sets, botanical serums, and niche fragrances.',
    examples: 'Skincare · Perfumes · Gift Sets',
    icon: Sparkles,
  },
  SPORTS: {
    description: 'Lightweight commuter bikes, tennis rackets, and home fitness gear.',
    examples: 'Bikes · Rackets · Dumbbells',
    icon: Bike,
  },
  VEHICLES: {
    description: 'Electric scooters, step-through e-bikes, and urban commuter rides.',
    examples: 'E-Bikes · Electric Scooters',
    icon: Car,
  },
  OTHER: {
    description: 'Acoustic instruments, analog film cameras, design books, and more.',
    examples: 'Guitars · Film Cameras · Books',
    icon: Package,
  },
};

export function CategoriesPage() {
  const { openConcierge } = useConcierge();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#22242a] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#d6b685] uppercase">
            Browse Marketplace
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#f5f3ef] sm:text-3xl">
            All Categories
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#b6b3ac]">
            Pick a category to explore verified peer-to-peer listings, or ask
            our AI Concierge to find exactly what fits your budget.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openConcierge()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#d6b685]/45 bg-[#24201a] px-4 text-xs font-semibold text-[#d6b685] transition hover:border-[#d6b685] hover:bg-[#2d271f]"
          >
            <Sparkles className="h-4 w-4" />
            <span>✨ Ask AI</span>
          </button>

          <Link
            to="/discover"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#d6b685] px-4 text-xs font-semibold text-[#141414] transition hover:bg-[#e2c598]"
          >
            <span>Explore all items</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Category Cards Grid */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LISTING_CATEGORIES.map((category) => {
          const meta = CATEGORY_META[category];
          const Icon = meta.icon;

          return (
            <Link
              key={category}
              to={`/discover?category=${category}`}
              className="group flex flex-col justify-between rounded-2xl border border-[#26282e] bg-[#151619] p-6 transition hover:border-[#d6b685]/60 hover:bg-[#191b1f]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#2c2f36] bg-[#1b1d22] text-[#d6b685] transition group-hover:border-[#d6b685]/50 group-hover:bg-[#24201a]">
                    <Icon className="h-6 w-6" />
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9c9992] transition group-hover:translate-x-0.5 group-hover:text-[#d6b685]">
                    <span>Browse</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>

                <h2 className="mt-4 text-lg font-bold text-[#f5f3ef] group-hover:text-[#d6b685]">
                  {CATEGORY_LABELS[category]}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#b6b3ac]">
                  {meta.description}
                </p>
              </div>

              <div className="mt-5 border-t border-[#22242a] pt-3">
                <span className="text-xs font-medium text-[#8b8882]">
                  {meta.examples}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}