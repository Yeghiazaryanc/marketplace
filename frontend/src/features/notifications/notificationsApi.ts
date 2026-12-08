import { baseApi } from '../../shared/api/baseApi';
import type {
  MarkAllNotificationsReadResponse,
  MarkNotificationReadResponse,
  NotificationsListResponse,
  NotificationsQueryArgs,
  UnreadCountResponse,
} from './notificationTypes';

export const notificationsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getNotifications: builder.query<
      NotificationsListResponse,
      NotificationsQueryArgs | void
    >({
      query: (params) => {
        const searchParams = new URLSearchParams();
        searchParams.set('page', String(params?.page ?? 1));
        searchParams.set('limit', String(params?.limit ?? 20));
        if (params?.unreadOnly) {
          searchParams.set('unreadOnly', 'true');
        }
        return `/notifications?${searchParams.toString()}`;
      },
      providesTags: [{ type: 'Notifications', id: 'LIST' }],
    }),

    getUnreadNotificationCount: builder.query<UnreadCountResponse, void>({
      query: () => '/notifications/unread-count',
      providesTags: [{ type: 'Notifications', id: 'UNREAD_COUNT' }],
    }),

    markNotificationRead: builder.mutation<
      MarkNotificationReadResponse,
      string
    >({
      query: (id) => ({
        url: `/notifications/${encodeURIComponent(id)}/read`,
        method: 'PATCH',
      }),
      async onQueryStarted(_id, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            notificationsApi.util.updateQueryData(
              'getUnreadNotificationCount',
              undefined,
              (draft) => {
                draft.data.unreadCount = data.data.unreadCount;
              }
            )
          );
        } catch {
          // Handled by caller
        }
      },
      invalidatesTags: [{ type: 'Notifications', id: 'LIST' }],
    }),

    markAllNotificationsRead: builder.mutation<
      MarkAllNotificationsReadResponse,
      void
    >({
      query: () => ({
        url: '/notifications/read-all',
        method: 'PATCH',
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const countPatch = dispatch(
          notificationsApi.util.updateQueryData(
            'getUnreadNotificationCount',
            undefined,
            (draft) => {
              draft.data.unreadCount = 0;
            }
          )
        );
        try {
          await queryFulfilled;
        } catch {
          countPatch.undo();
        }
      },
      invalidatesTags: [
        { type: 'Notifications', id: 'LIST' },
        { type: 'Notifications', id: 'UNREAD_COUNT' },
      ],
    }),
  }),
});

export const {
  useGetNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} = notificationsApi;