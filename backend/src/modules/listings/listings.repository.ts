import {
  Listing,
  ListingCategory,
  ListingCondition,
  ListingStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';
import { ListListingsQuery, UpdateListingInput } from './listings.schema';

export interface ListingSellerSummary {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

export interface ListingWithSellerRecord {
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
  createdAt: Date;
  updatedAt: Date;
  seller: ListingSellerSummary;
}

export interface SellerRatingStats {
  averageRating: number;
  ratingsCount: number;
}

const listingSelect = {
  id: true,
  sellerId: true,
  title: true,
  description: true,
  priceCents: true,
  category: true,
  condition: true,
  status: true,
  reservedUntil: true,
  images: true,
  createdAt: true,
  updatedAt: true,
  seller: {
    select: {
      id: true,
      username: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
} satisfies Prisma.ListingSelect;

export class ListingsRepository {
  constructor(private db: PrismaClient = defaultPrisma) {}

  setDb(db: PrismaClient): void {
    this.db = db;
  }

  async findManyWithFilters(query: ListListingsQuery): Promise<{
    items: ListingWithSellerRecord[];
    total: number;
  }> {
    const now = new Date();
    const andConditions: Prisma.ListingWhereInput[] = [];

    if (query.status === ListingStatus.AVAILABLE) {
      andConditions.push({
        OR: [
          { status: ListingStatus.AVAILABLE },
          {
            status: ListingStatus.RESERVED,
            reservedUntil: { lte: now },
          },
        ],
      });
    } else if (query.status === ListingStatus.RESERVED) {
      andConditions.push({
        status: ListingStatus.RESERVED,
        reservedUntil: { gt: now },
      });
    } else {
      andConditions.push({ status: query.status });
    }

    if (query.category) andConditions.push({ category: query.category });
    if (query.condition) andConditions.push({ condition: query.condition });
    if (query.sellerId) andConditions.push({ sellerId: query.sellerId });

    if (query.minPriceCents !== undefined || query.maxPriceCents !== undefined) {
      andConditions.push({
        priceCents: {
          ...(query.minPriceCents !== undefined ? { gte: query.minPriceCents } : {}),
          ...(query.maxPriceCents !== undefined ? { lte: query.maxPriceCents } : {}),
        },
      });
    }

    if (query.q) {
      andConditions.push({
        OR: [
          { title: { contains: query.q, mode: 'insensitive' } },
          { description: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.ListingWhereInput = { AND: andConditions };

    const orderBy: Prisma.ListingOrderByWithRelationInput =
      query.sort === 'price_asc'
        ? { priceCents: 'asc' }
        : query.sort === 'price_desc'
          ? { priceCents: 'desc' }
          : { createdAt: 'desc' };

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      this.db.listing.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
        select: listingSelect,
      }),
      this.db.listing.count({ where }),
    ]);

    return { items, total };
  }

  async findBySeller(
    sellerId: string,
    page: number,
    limit: number
  ): Promise<{ items: ListingWithSellerRecord[]; total: number }> {
    const where: Prisma.ListingWhereInput = { sellerId };
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.db.listing.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: listingSelect,
      }),
      this.db.listing.count({ where }),
    ]);

    return { items, total };
  }

  async findDetailedById(id: string): Promise<ListingWithSellerRecord | null> {
    return this.db.listing.findUnique({
      where: { id },
      select: listingSelect,
    });
  }

  async findRawById(id: string): Promise<Listing | null> {
    return this.db.listing.findUnique({
      where: { id },
    });
  }

  async findFavoritedListingIds(userId: string, listingIds: string[]): Promise<Set<string>> {
    if (listingIds.length === 0) {
      return new Set<string>();
    }

    // Single batch query — prevents N+1 lookups on paginated feeds
    const rows = await this.db.favorite.findMany({
      where: {
        userId,
        listingId: { in: listingIds },
      },
      select: { listingId: true },
    });

    return new Set(rows.map((row) => row.listingId));
  }

  async getSellerRatingStats(sellerId: string): Promise<SellerRatingStats> {
    const stats = await this.db.review.aggregate({
      where: { targetUserId: sellerId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    return {
      averageRating:
        stats._avg.rating !== null ? Number(stats._avg.rating.toFixed(2)) : 0,
      ratingsCount: stats._count.rating,
    };
  }

  async create(
    sellerId: string,
    data: {
      title: string;
      description: string;
      priceCents: number;
      category: ListingCategory;
      condition: ListingCondition;
      images: string[];
    }
  ): Promise<ListingWithSellerRecord> {
    return this.db.listing.create({
      data: {
        sellerId,
        title: data.title,
        description: data.description,
        priceCents: data.priceCents,
        category: data.category,
        condition: data.condition,
        status: ListingStatus.AVAILABLE,
        images: data.images,
      },
      select: listingSelect,
    });
  }

  async updateById(
    id: string,
    data: UpdateListingInput
  ): Promise<ListingWithSellerRecord> {
    return this.db.listing.update({
      where: { id },
      data,
      select: listingSelect,
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.db.listing.delete({
      where: { id },
    });
  }
}

export const listingsRepository = new ListingsRepository();