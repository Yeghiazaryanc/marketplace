import type {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  PaginationMeta,
} from '../listings/listingTypes';

export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
export type OrderRole = 'buyer' | 'seller';

export interface OrderParticipantSummary {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

export interface OrderListingSummary {
  id: string;
  title: string;
  priceCents: number;
  category: ListingCategory;
  condition: ListingCondition;
  status: ListingStatus;
  images: string[];
  reservedUntil: string | null;
}

export interface OrderReviewSummary {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  amountCents: number;
  status: OrderStatus;
  stripeSessionId: string | null;
  stripeCheckoutUrl: string | null;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  listing: OrderListingSummary;
  buyer: OrderParticipantSummary;
  seller: OrderParticipantSummary;
  review: OrderReviewSummary | null;
}

export interface CreateCheckoutRequest {
  listingId: string;
  idempotencyKey: string;
}

export interface CreateCheckoutResponse {
  data: {
    orderId: string;
    checkoutUrl: string;
    reservedUntil: string;
  };
}

export interface MyOrdersQueryArgs {
  role: OrderRole;
  page?: number;
  limit?: number;
}

export interface MyOrdersResponse {
  data: {
    items: OrderItem[];
    meta: PaginationMeta;
  };
}

export interface SingleOrderResponse {
  data: {
    order: OrderItem;
  };
}

export interface CancelOrderResponse {
  data: {
    orderId: string;
    status: OrderStatus;
  };
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pending payment',
  PAID: 'Paid',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

export const ORDER_STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  PAID: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  PENDING: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
  CANCELLED: 'border-[#3a3d46] bg-[#23252c] text-[#b6b3ac]',
  EXPIRED: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
};