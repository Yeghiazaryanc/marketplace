import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import { authReducer } from '../features/auth/authSlice';
import {
  CHECKOUT_POLL_MAX_ATTEMPTS,
  classifyCancelReleaseOutcome,
  evaluateCheckoutPollState,
  generateIdempotencyKey,
  getOrderActionVisibility,
} from '../features/orders/orderUtils';
import { ReviewModal } from '../features/reviews/ReviewModal';
import {
  REVIEW_COMMENT_MAX_LENGTH,
  reviewFormSchema,
} from '../features/reviews/reviewUtils';
import { baseApi } from '../shared/api/baseApi';
import { toastReducer } from '../shared/toast/toastSlice';

function createTestStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      toast: toastReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('Checkout success polling state machine', () => {
  it('continues polling while PENDING within max attempts and stops on timeout', () => {
    expect(evaluateCheckoutPollState('PENDING', 1)).toBe('POLL');
    expect(
      evaluateCheckoutPollState('PENDING', CHECKOUT_POLL_MAX_ATTEMPTS - 1)
    ).toBe('POLL');
    expect(
      evaluateCheckoutPollState('PENDING', CHECKOUT_POLL_MAX_ATTEMPTS)
    ).toBe('STOP_TIMEOUT');
  });

  it('stops immediately on PAID, CANCELLED, or EXPIRED', () => {
    expect(evaluateCheckoutPollState('PAID', 1)).toBe('STOP_PAID');
    expect(evaluateCheckoutPollState('CANCELLED', 1)).toBe(
      'STOP_TERMINAL_FAILURE'
    );
    expect(evaluateCheckoutPollState('EXPIRED', 2)).toBe(
      'STOP_TERMINAL_FAILURE'
    );
  });

  it('generates valid unique Idempotency-Keys', () => {
    const k1 = generateIdempotencyKey();
    const k2 = generateIdempotencyKey();
    expect(k1.length).toBeGreaterThanOrEqual(8);
    expect(k1).not.toBe(k2);
  });
});

describe('Checkout cancel auto-release idempotency', () => {
  it('treats both 200 success and 409 Conflict as clean reservation release', () => {
    expect(classifyCancelReleaseOutcome(true, null)).toBe('RELEASED');
    expect(classifyCancelReleaseOutcome(false, 409)).toBe('ALREADY_RELEASED');
    expect(classifyCancelReleaseOutcome(false, 403)).toBe('ERROR');
    expect(classifyCancelReleaseOutcome(false, 500)).toBe('ERROR');
  });
});

describe('My Purchases status-based action visibility', () => {
  const existingReview = {
    id: 'rev-1',
    rating: 5,
    comment: 'Great seller',
    createdAt: '2026-12-07T00:00:00.000Z',
  };

  it('shows Cancel Reservation only for buyer PENDING orders', () => {
    expect(
      getOrderActionVisibility({ status: 'PENDING', review: null }, 'buyer')
    ).toEqual({
      showCancelReservation: true,
      showLeaveReview: false,
      showReviewedBadge: false,
    });

    expect(
      getOrderActionVisibility({ status: 'PENDING', review: null }, 'seller')
    ).toEqual({
      showCancelReservation: false,
      showLeaveReview: false,
      showReviewedBadge: false,
    });
  });

  it('shows Leave a Review only for unreviewed buyer PAID orders and badge once reviewed', () => {
    expect(
      getOrderActionVisibility({ status: 'PAID', review: null }, 'buyer')
    ).toEqual({
      showCancelReservation: false,
      showLeaveReview: true,
      showReviewedBadge: false,
    });

    expect(
      getOrderActionVisibility(
        { status: 'PAID', review: existingReview },
        'buyer'
      )
    ).toEqual({
      showCancelReservation: false,
      showLeaveReview: false,
      showReviewedBadge: true,
    });

    expect(
      getOrderActionVisibility({ status: 'CANCELLED', review: null }, 'buyer')
    ).toEqual({
      showCancelReservation: false,
      showLeaveReview: false,
      showReviewedBadge: false,
    });

    expect(
      getOrderActionVisibility({ status: 'EXPIRED', review: null }, 'buyer')
    ).toEqual({
      showCancelReservation: false,
      showLeaveReview: false,
      showReviewedBadge: false,
    });
  });
});

describe('ReviewModal & reviewFormSchema validation', () => {
  it('enforces integer 1-5 rating and 1000-character trimmed comment limit', () => {
    expect(reviewFormSchema.safeParse({ rating: 0, comment: 'Hi' }).success).toBe(
      false
    );
    expect(reviewFormSchema.safeParse({ rating: 6, comment: 'Hi' }).success).toBe(
      false
    );
    expect(
      reviewFormSchema.safeParse({
        rating: 5,
        comment: 'a'.repeat(REVIEW_COMMENT_MAX_LENGTH + 1),
      }).success
    ).toBe(false);

    const valid = reviewFormSchema.safeParse({
      rating: 4,
      comment: '  Smooth transaction!  ',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.comment).toBe('Smooth transaction!');
    }
  });

  it('shows inline validation error in ReviewModal when submitting without selecting stars', () => {
    render(
      <Provider store={createTestStore()}>
        <ReviewModal
          isOpen
          orderId="order-1"
          listingTitle="Graphite Pro Smartphone"
          sellerName="Alex Morgan"
          onClose={vi.fn()}
        />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));

    expect(
      screen.getByText('Please select a rating from 1 to 5 stars')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: '5 stars' }));
    expect(
      screen.queryByText('Please select a rating from 1 to 5 stars')
    ).not.toBeInTheDocument();
    expect(screen.getByText('5/5 · Excellent')).toBeInTheDocument();
  });
});