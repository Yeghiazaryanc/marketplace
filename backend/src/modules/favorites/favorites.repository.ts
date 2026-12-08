import {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';

export interface FavoritedListingRecord {
  id: string;
  createdAt: Date;
  listing: {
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
    seller: {
      id: string;
      username: string;
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
    };
  };
}

export class FavoritesRepository {
  constructor(private db: PrismaClient = defaultPrisma) {}

  setDb(db: PrismaClient): void {
    this.db = db;
  }

  async listingExists(listingId: string): Promise<boolean> {
    const found = await this.db.listing.findUnique({
      where: { id: listingId },
      select: { id: true },
    });
    return found !== null;
  }

  async findByUserPaginated(
    userId: string,
    page: number,
    limit: number
  ): Promise<{ items: FavoritedListingRecord[]; total: number }> {
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.db.favorite.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          createdAt: true,
          listing: {
            select: {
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
            },
          },
        },
      }),
      this.db.favorite.count({ where: { userId } }),
    ]);

    return { items, total };
  }

  async addIdempotent(userId: string, listingId: string): Promise<void> {
    try {
      await this.db.favorite.upsert({
        where: {
          userId_listingId: {
            userId,
            listingId,
          },
        },
        update: {},
        create: {
          userId,
          listingId,
        },
      });
    } catch (error: unknown) {
      // Handle concurrent insert race cleanly as idempotent success
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return;
      }
      throw error;
    }
  }

  async removeIdempotent(userId: string, listingId: string): Promise<number> {
    const result = await this.db.favorite.deleteMany({
      where: { userId, listingId },
    });
    return result.count;
  }
}

export const favoritesRepository = new FavoritesRepository();