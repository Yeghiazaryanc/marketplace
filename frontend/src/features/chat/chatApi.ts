import { baseApi } from '../../shared/api/baseApi';
import type {
  ConversationsListResponse,
  CreateConversationResponse,
  MarkConversationReadResponse,
  MessagesPageResponse,
  SendMessageResponse,
} from './chatTypes';

export interface GetMessagesArgs {
  conversationId: string;
  before?: string;
  limit?: number;
}

export interface SendMessageArgs {
  conversationId: string;
  content: string;
}

export const chatApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    startConversation: builder.mutation<
      CreateConversationResponse,
      { listingId: string }
    >({
      query: ({ listingId }) => ({
        url: '/conversations',
        method: 'POST',
        body: { listingId },
      }),
      invalidatesTags: [{ type: 'Conversations', id: 'LIST' }],
    }),

    getConversations: builder.query<ConversationsListResponse, void>({
      query: () => '/conversations',
      providesTags: (result) =>
        result
          ? [
              ...result.data.items.map((conv) => ({
                type: 'Conversations' as const,
                id: conv.id,
              })),
              { type: 'Conversations' as const, id: 'LIST' },
            ]
          : [{ type: 'Conversations' as const, id: 'LIST' }],
    }),

    getConversationMessages: builder.query<
      MessagesPageResponse,
      GetMessagesArgs
    >({
      query: ({ conversationId, before, limit = 30 }) => {
        const params = new URLSearchParams({ limit: String(limit) });
        if (before) params.set('before', before);
        return `/conversations/${encodeURIComponent(conversationId)}/messages?${params.toString()}`;
      },
      providesTags: (_result, _error, { conversationId }) => [
        { type: 'Messages', id: conversationId },
      ],
    }),

    sendMessage: builder.mutation<SendMessageResponse, SendMessageArgs>({
      query: ({ conversationId, content }) => ({
        url: `/conversations/${encodeURIComponent(conversationId)}/messages`,
        method: 'POST',
        body: { content },
      }),
    }),

    markConversationRead: builder.mutation<
      MarkConversationReadResponse,
      string
    >({
      query: (conversationId) => ({
        url: `/conversations/${encodeURIComponent(conversationId)}/read`,
        method: 'PATCH',
      }),
      async onQueryStarted(conversationId, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          chatApi.util.updateQueryData('getConversations', undefined, (draft) => {
            const target = draft.data.items.find((c) => c.id === conversationId);
            if (target) {
              target.unreadCount = 0;
            }
          })
        );

        try {
          await queryFulfilled;
          // Refresh notification counters because backend also marks NEW_MESSAGE notifications read
          dispatch(
            baseApi.util.invalidateTags([
              { type: 'Notifications', id: 'UNREAD_COUNT' },
              { type: 'Notifications', id: 'LIST' },
            ])
          );
        } catch {
          patch.undo();
        }
      },
    }),
  }),
});

export const {
  useStartConversationMutation,
  useGetConversationsQuery,
  useGetConversationMessagesQuery,
  useLazyGetConversationMessagesQuery,
  useSendMessageMutation,
  useMarkConversationReadMutation,
} = chatApi;