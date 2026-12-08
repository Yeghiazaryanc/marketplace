import { baseApi } from '../../shared/api/baseApi';
import type {
  CancelOrderResponse,
  CreateCheckoutRequest,
  CreateCheckoutResponse,
  MyOrdersQueryArgs,
  MyOrdersResponse,
  SingleOrderResponse,
} from './orderTypes';

export const ordersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createCheckout: builder.mutation<
      CreateCheckoutResponse,
      CreateCheckoutRequest
    >({
      query: ({ listingId, idempotencyKey }) => ({
        url: '/orders/checkout',
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        body: { listingId },
      }),
      invalidatesTags: (_result, _error, { listingId }) => [
        { type: 'Listings', id: listingId },
        { type: 'Listings', id: 'LIST' },
        { type: 'Orders', id: 'LIST' },
      ],
    }),

    getMyOrders: builder.query<MyOrdersResponse, MyOrdersQueryArgs>({
      query: ({ role, page = 1, limit = 12 }) =>
        `/orders/me?role=${role}&page=${page}&limit=${limit}`,
      providesTags: (result) =>
        result
          ? [
              ...result.data.items.map((item) => ({
                type: 'Orders' as const,
                id: item.id,
              })),
              { type: 'Orders' as const, id: 'LIST' },
            ]
          : [{ type: 'Orders' as const, id: 'LIST' }],
    }),

    getOrderById: builder.query<SingleOrderResponse, string>({
      query: (id) => `/orders/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Orders', id }],
    }),

    getOrderBySessionId: builder.query<SingleOrderResponse, string>({
      query: (stripeSessionId) =>
        `/orders/by-session/${encodeURIComponent(stripeSessionId)}`,
      providesTags: (result) =>
        result
          ? [{ type: 'Orders', id: result.data.order.id }]
          : [{ type: 'Orders', id: 'SESSION' }],
    }),

    cancelOrder: builder.mutation<CancelOrderResponse, string>({
      query: (orderId) => ({
        url: `/orders/${orderId}/cancel`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, orderId) => [
        { type: 'Orders', id: orderId },
        { type: 'Orders', id: 'LIST' },
        { type: 'Listings', id: 'LIST' },
        { type: 'Listings', id: 'MINE' },
        'UserProfile',
      ],
    }),
  }),
});

export const {
  useCreateCheckoutMutation,
  useGetMyOrdersQuery,
  useGetOrderByIdQuery,
  useGetOrderBySessionIdQuery,
  useLazyGetOrderBySessionIdQuery,
  useCancelOrderMutation,
} = ordersApi;