import { Order, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';

export interface ReviewWithReviewerRecord {
  id: string;
  orderId: string;
  reviewerId: string;
  targetUserId: string;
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

const reviewSelect = {
  id: true,
  orderId: true,
  reviewerId: true,
  targetUserId: true,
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
};

export class ReviewsRepository {
  constructor(private db: PrismaClient = defaultPrisma) {}

  setDb(db: PrismaClient): void {
    this.db = db;
  }

  async findOrderById(orderId: string): Promise<Order | null> {
    return this.db.order.findUnique({ where: { id: orderId } });
  }

  async findByOrderId(orderId: string): Promise<{ id: string } | null> {
    return this.db.review.findUnique({
      where: { orderId },
      select: { id: true },
    });
  }

  async create(data: {
    orderId: string;
    reviewerId: string;
    targetUserId: string;
    rating: number;
    comment: string | null;
  }): Promise<ReviewWithReviewerRecord> {
    return this.db.review.create({
      data,
      select: reviewSelect,
    });
  }

  async findByTargetUserPaginated(
    targetUserId: string,
    page: number,
    limit: number
  ): Promise<{ items: ReviewWithReviewerRecord[]; total: number }> {
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.db.review.findMany({
        where: { targetUserId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: reviewSelect,
      }),
      this.db.review.count({ where: { targetUserId } }),
    ]);

    return { items, total };
  }
}

export const reviewsRepository = new ReviewsRepository();