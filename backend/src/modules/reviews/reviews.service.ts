import { NotificationType, OrderStatus } from '@prisma/client';
import { AppError } from '../../shared/errors/AppError';
import { DomainNotifier } from '../../shared/types/notifier';
import { notificationsService } from '../notifications/notifications.service';
import { CreateReviewInput } from './reviews.schema';
import {
  reviewsRepository,
  ReviewsRepository,
  ReviewWithReviewerRecord,
} from './reviews.repository';

export class ReviewsService {
  constructor(
    private readonly repository: ReviewsRepository = reviewsRepository,
    private notifier: DomainNotifier = notificationsService
  ) {}

  setNotifier(notifier: DomainNotifier): void {
    this.notifier = notifier;
  }

  async createReview(
    actorUserId: string,
    input: CreateReviewInput
  ): Promise<ReviewWithReviewerRecord> {
    const order = await this.repository.findOrderById(input.orderId);
    if (!order) {
      throw AppError.notFound('Order not found');
    }

    if (order.buyerId !== actorUserId) {
      throw AppError.forbidden('Only the buyer of this order can leave a review');
    }

    if (order.status !== OrderStatus.PAID) {
      throw AppError.conflict('You can only review a completed (PAID) order');
    }

    const existing = await this.repository.findByOrderId(order.id);
    if (existing) {
      throw AppError.conflict('A review has already been submitted for this order');
    }

    const created = await this.repository.create({
      orderId: order.id,
      reviewerId: order.buyerId,
      targetUserId: order.sellerId,
      rating: input.rating,
      comment: input.comment && input.comment.length > 0 ? input.comment : null,
    });

    const reviewerName =
      `${created.reviewer.firstName} ${created.reviewer.lastName}`.trim() ||
      `@${created.reviewer.username}`;

    await this.notifier.notifyBestEffort({
      userId: order.sellerId,
      type: NotificationType.NEW_REVIEW,
      title: `New ${created.rating}-star review`,
      body: created.comment
        ? `${reviewerName} left a ${created.rating}-star review: "${created.comment.slice(0, 100)}"`
        : `${reviewerName} left you a ${created.rating}-star review.`,
      metadata: {
        reviewId: created.id,
        orderId: order.id,
        rating: created.rating,
      },
    });

    return created;
  }

  async listUserReviews(
    targetUserId: string,
    page: number,
    limit: number
  ): Promise<{
    items: ReviewWithReviewerRecord[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const { items, total } = await this.repository.findByTargetUserPaginated(
      targetUserId,
      page,
      limit
    );

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}

export const reviewsService = new ReviewsService();