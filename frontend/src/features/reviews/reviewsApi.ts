import { baseApi } from '../../shared/api/baseApi';
import type {
  CreateReviewRequest,
  CreateReviewResponse,
  UserReviewsResponse,
} from './reviewTypes';

export const reviewsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createReview: builder.mutation<
      CreateReviewResponse,
      CreateReviewRequest & { sellerUsername?: string }
    >({
      query: ({ orderId, rating, comment }) => ({
        url: '/reviews',
        method: 'POST',
        body: {
          orderId,
          rating,
          ...(comment && comment.trim().length > 0
            ? { comment: comment.trim() }
            : {}),
        },
      }),
      invalidatesTags: (_result, _error, { orderId, sellerUsername }) => [
        { type: 'Orders', id: orderId },
        { type: 'Orders', id: 'LIST' },
        { type: 'Orders', id: 'SESSION' },
        { type: 'Reviews', id: 'LIST' },
        'UserProfile',
        ...(sellerUsername
          ? [{ type: 'UserProfile' as const, id: sellerUsername.toLowerCase() }]
          : []),
      ],
    }),

    getUserReviews: builder.query<
      UserReviewsResponse,
      { userId: string; page?: number; limit?: number }
    >({
      query: ({ userId, page = 1, limit = 12 }) =>
        `/reviews/user/${encodeURIComponent(userId)}?page=${page}&limit=${limit}`,
      providesTags: [{ type: 'Reviews', id: 'LIST' }],
    }),
  }),
});

export const { useCreateReviewMutation, useGetUserReviewsQuery } = reviewsApi;