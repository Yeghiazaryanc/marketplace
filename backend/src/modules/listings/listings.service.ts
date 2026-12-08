import { ListingCategory, ListingCondition, ListingStatus } from '@prisma/client';
import { AppError } from '../../shared/errors/AppError';
import {
  CreateListingInput,
  ListListingsQuery,
  MyListingsQuery,
  UpdateListingInput,
} from './listings.schema';
import {
  listingsRepository,
  ListingsRepository,
  ListingSellerSummary,
  ListingWithSellerRecord,
} from './listings.repository';
import { ListingEmbeddingSync } from '../../shared/types/embeddingSync';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListingItemDto {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
  status: ListingStatus;
  reservedUntil: Date | null;
  images: string[];
  isFavorited: boolean;
  seller: ListingSellerSummary;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListingDetailDto extends Omit<ListingItemDto, 'seller'> {
  seller: ListingSellerSummary & {
    averageRating: number;
    ratingsCount: number;
  };
}

function resolveEffectiveListingStatus(
  status: ListingStatus,
  reservedUntil: Date | null
): { status: ListingStatus; reservedUntil: Date | null } {
  if (
    status === ListingStatus.RESERVED &&
    reservedUntil !== null &&
    reservedUntil.getTime() <= Date.now()
  ) {
    return { status: ListingStatus.AVAILABLE, reservedUntil: null };
  }
  return { status, reservedUntil };
}

function toListingDto(
  record: ListingWithSellerRecord,
  isFavorited: boolean
): ListingItemDto {
  const effective = resolveEffectiveListingStatus(
    record.status,
    record.reservedUntil
  );
  return {
    id: record.id,
    sellerId: record.sellerId,
    title: record.title,
    description: record.description,
    priceCents: record.priceCents,
    category: record.category,
    condition: record.condition,
    status: effective.status,
    reservedUntil: effective.reservedUntil,
    images: record.images,
    isFavorited,
    seller: record.seller,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}


export class ListingsService {
  private embeddingSync: ListingEmbeddingSync | null = null;

  constructor(private readonly repository: ListingsRepository = listingsRepository) {}

  setEmbeddingSync(sync: ListingEmbeddingSync | null): void {
    this.embeddingSync = sync;
  }

  async listListings(
    query: ListListingsQuery,
    viewerId?: string
  ): Promise<{ items: ListingItemDto[]; meta: PaginationMeta }> {
    const { items, total } = await this.repository.findManyWithFilters(query);

    const favoritedSet = viewerId
      ? await this.repository.findFavoritedListingIds(
          viewerId,
          items.map((item) => item.id)
        )
      : new Set<string>();

    return {
      items: items.map((item) => toListingDto(item, favoritedSet.has(item.id))),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  async listMyListings(
    sellerId: string,
    query: MyListingsQuery
  ): Promise<{ items: ListingItemDto[]; meta: PaginationMeta }> {
    const { items, total } = await this.repository.findBySeller(
      sellerId,
      query.page,
      query.limit
    );

    const favoritedSet = await this.repository.findFavoritedListingIds(
      sellerId,
      items.map((item) => item.id)
    );

    return {
      items: items.map((item) => toListingDto(item, favoritedSet.has(item.id))),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  async getListingById(id: string, viewerId?: string): Promise<ListingDetailDto> {
    const listing = await this.repository.findDetailedById(id);
    if (!listing) {
      throw AppError.notFound('Listing not found');
    }

    const [sellerStats, favoritedSet] = await Promise.all([
      this.repository.getSellerRatingStats(listing.sellerId),
      viewerId
        ? this.repository.findFavoritedListingIds(viewerId, [listing.id])
        : Promise.resolve(new Set<string>()),
    ]);

    const effective = resolveEffectiveListingStatus(
      listing.status,
      listing.reservedUntil
    );

    return {
      id: listing.id,
      sellerId: listing.sellerId,
      title: listing.title,
      description: listing.description,
      priceCents: listing.priceCents,
      category: listing.category,
      condition: listing.condition,
      status: effective.status,
      reservedUntil: effective.reservedUntil,
      images: listing.images,
      isFavorited: favoritedSet.has(listing.id),
      seller: {
        ...listing.seller,
        averageRating: sellerStats.averageRating,
        ratingsCount: sellerStats.ratingsCount,
      },
      createdAt: listing.createdAt,
      updatedAt: listing.updatedAt,
    };
  }

  async createListing(
    sellerId: string,
    input: CreateListingInput
  ): Promise<ListingItemDto> {
    const created = await this.repository.create(sellerId, input);
    if (this.embeddingSync) {
      void this.embeddingSync.syncListingEmbeddingBestEffort(created).catch(() => {});
    }
    return toListingDto(created, false);
  }

  async updateListing(
    listingId: string,
    actorUserId: string,
    input: UpdateListingInput
  ): Promise<ListingItemDto> {
    const existing = await this.repository.findRawById(listingId);
    if (!existing) {
      throw AppError.notFound('Listing not found');
    }

    // IDOR protection: enforce ownership before state checks
    if (existing.sellerId !== actorUserId) {
      throw AppError.forbidden('You do not have permission to edit this listing');
    }

    if (existing.status !== ListingStatus.AVAILABLE) {
      throw AppError.conflict(
        `Cannot edit a listing with status ${existing.status}`
      );
    }

    const updated = await this.repository.updateById(listingId, input);
    const shouldRefreshEmbedding =
      input.title !== undefined ||
      input.description !== undefined ||
      input.priceCents !== undefined ||
      input.category !== undefined ||
      input.condition !== undefined;

    if (shouldRefreshEmbedding && this.embeddingSync) {
      void this.embeddingSync.syncListingEmbeddingBestEffort(updated).catch(() => {});
    }
    const favoritedSet = await this.repository.findFavoritedListingIds(actorUserId, [
      updated.id,
    ]);
    return toListingDto(updated, favoritedSet.has(updated.id));
  }

  async deleteListing(listingId: string, actorUserId: string): Promise<void> {
    const existing = await this.repository.findRawById(listingId);
    if (!existing) {
      throw AppError.notFound('Listing not found');
    }

    if (existing.sellerId !== actorUserId) {
      throw AppError.forbidden('You do not have permission to delete this listing');
    }

    if (existing.status !== ListingStatus.AVAILABLE) {
      throw AppError.conflict(
        `Cannot delete a listing with status ${existing.status}`
      );
    }

    await this.repository.deleteById(listingId);
  }
}

export const listingsService = new ListingsService();