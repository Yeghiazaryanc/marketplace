import {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  PrismaClient,
  User,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';

export interface PublicProfileListingRecord {
  id: string;
  title: string;
  description: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
  status: ListingStatus;
  images: string[];
  createdAt: Date;
}

export interface PublicProfileReviewRecord {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  reviewer: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
}

export interface PublicProfileAggregate {
  user: {
    id: string;
    username: string;
    firstName: string;
    lastName: string;
    bio: string | null;
    avatarUrl: string | null;
    createdAt: Date;
  };
  stats: {
    listingsCount: number;
    soldCount: number;
    averageRating: number;
    ratingsCount: number;
  };
  activeListings: PublicProfileListingRecord[];
  reviews: PublicProfileReviewRecord[];
}

export interface UpdateUserFields {
  firstName?: string;
  lastName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string | null;
}

export class UsersRepository {
  constructor(private db: PrismaClient = defaultPrisma) {}

  setDb(db: PrismaClient): void {
    this.db = db;
  }

  async findById(id: string): Promise<User | null> {
    return this.db.user.findUnique({ where: { id } });
  }

  async findByUsernameExcludingId(username: string, excludeUserId: string): Promise<{ id: string } | null> {
    return this.db.user.findFirst({
      where: {
        username: username.toLowerCase(),
        NOT: { id: excludeUserId },
      },
      select: { id: true },
    });
  }

  async updateProfile(id: string, data: UpdateUserFields): Promise<User> {
    return this.db.user.update({
      where: { id },
      data,
    });
  }

  async updatePasswordAndBumpTokenVersion(id: string, passwordHash: string): Promise<User> {
    return this.db.user.update({
      where: { id },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
    });
  }

  async findPublicProfileByUsername(username: string): Promise<PublicProfileAggregate | null> {
    const user = await this.db.user.findUnique({
      where: { username: username.toLowerCase() },
      select: {
        id: true,
        username: true,
        firstName: true,
        lastName: true,
        bio: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    if (!user) {
      return null;
    }

    const [listingsCount, soldCount, reviewStats, activeListings, reviews] = await Promise.all([
      this.db.listing.count({ where: { sellerId: user.id } }),
      this.db.listing.count({
        where: { sellerId: user.id, status: ListingStatus.SOLD },
      }),
      this.db.review.aggregate({
        where: { targetUserId: user.id },
        _avg: { rating: true },
        _count: { rating: true },
      }),
      this.db.listing.findMany({
        where: { sellerId: user.id, status: ListingStatus.AVAILABLE },
        orderBy: { createdAt: 'desc' },
        take: 24,
        select: {
          id: true,
          title: true,
          description: true,
          priceCents: true,
          category: true,
          condition: true,
          status: true,
          images: true,
          createdAt: true,
        },
      }),
      this.db.review.findMany({
        where: { targetUserId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          reviewer: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
          },
        },
      }),
    ]);

    const averageRating =
      reviewStats._avg.rating !== null
        ? Number(reviewStats._avg.rating.toFixed(2))
        : 0;

    return {
      user,
      stats: {
        listingsCount,
        soldCount,
        averageRating,
        ratingsCount: reviewStats._count.rating,
      },
      activeListings,
      reviews,
    };
  }
}

export const usersRepository = new UsersRepository();