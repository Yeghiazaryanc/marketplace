import { baseApi } from '../../shared/api/baseApi';
import { pushToast } from '../../shared/toast/toastSlice';
import { parseApiError } from '../../shared/utils/apiError';
import { listingsApi } from '../listings/listingsApi';
import type {
  ListingsListResponse,
  ListingsQueryParams,
} from '../listings/listingTypes';

export interface FavoritesQueryArgs {
  page?: number;
  limit?: number;
}

export const favoritesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFavorites: builder.query<ListingsListResponse, FavoritesQueryArgs | void>(
      {
        query: (params) => {
          const page = params?.page ?? 1;
          const limit = params?.limit ?? 12;
          return `/favorites?page=${page}&limit=${limit}`;
        },
        providesTags: [{ type: 'Favorites', id: 'LIST' }],
      }
    ),

    removeFavoriteOptimistic: builder.mutation<
      { data: { listingId: string; isFavorited: boolean } },
      string
    >({
      query: (listingId) => ({
        url: `/favorites/${listingId}`,
        method: 'DELETE',
      }),
      async onQueryStarted(listingId, { dispatch, getState, queryFulfilled }) {
        const state = getState() as Parameters<
          typeof favoritesApi.util.selectInvalidatedBy
        >[0];

        const patches: Array<{ undo: () => void }> = [];

        // 1. Optimistically remove from all cached Favorites pages
        const cachedFavQueries = favoritesApi.util.selectInvalidatedBy(state, [
          { type: 'Favorites', id: 'LIST' },
        ]);

        for (const entry of cachedFavQueries) {
          if (entry.endpointName === 'getFavorites') {
            patches.push(
              dispatch(
                favoritesApi.util.updateQueryData(
                  'getFavorites',
                  entry.originalArgs as FavoritesQueryArgs | void,
                  (draft) => {
                    const beforeLen = draft.data.items.length;
                    draft.data.items = draft.data.items.filter(
                      (item) => item.id !== listingId
                    );
                    if (draft.data.items.length < beforeLen) {
                      draft.data.meta.total = Math.max(
                        0,
                        draft.data.meta.total - 1
                      );
                      draft.data.meta.totalPages =
                        draft.data.meta.total === 0
                          ? 0
                          : Math.ceil(
                              draft.data.meta.total / draft.data.meta.limit
                            );
                    }
                  }
                )
              )
            );
          }
        }

        // 2. Keep Landing / Discover / Detail caches in sync
        const cachedListQueries = listingsApi.util.selectInvalidatedBy(state, [
          { type: 'Listings', id: 'LIST' },
        ]);

        for (const entry of cachedListQueries) {
          if (entry.endpointName === 'getListings') {
            patches.push(
              dispatch(
                listingsApi.util.updateQueryData(
                  'getListings',
                  entry.originalArgs as ListingsQueryParams | void,
                  (draft) => {
                    const found = draft.data.items.find(
                      (item) => item.id === listingId
                    );
                    if (found) found.isFavorited = false;
                  }
                )
              )
            );
          }
        }

        patches.push(
          dispatch(
            listingsApi.util.updateQueryData(
              'getListingById',
              listingId,
              (draft) => {
                draft.data.listing.isFavorited = false;
              }
            )
          )
        );

        try {
          await queryFulfilled;
        } catch (err: unknown) {
          for (const patch of patches) {
            patch.undo();
          }
          const parsed = parseApiError(
            (err as { error?: unknown })?.error ?? err,
            'Could not remove listing from favorites.'
          );
          dispatch(
            pushToast({
              variant: 'error',
              title: 'Failed to update favorites',
              description: parsed.message,
            })
          );
        }
      },
      invalidatesTags: [{ type: 'Favorites', id: 'LIST' }],
    }),
  }),
});

export const { useGetFavoritesQuery, useRemoveFavoriteOptimisticMutation } =
  favoritesApi;