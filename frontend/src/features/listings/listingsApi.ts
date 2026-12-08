import { baseApi } from '../../shared/api/baseApi';
import { pushToast } from '../../shared/toast/toastSlice';
import { parseApiError } from '../../shared/utils/apiError';
import type {
  CreateListingPayload,
  DeleteListingResponse,
  ListingDetailResponse,
  ListingMutationResponse,
  ListingsListResponse,
  ListingsQueryParams,
  UpdateListingPayload,
  UploadImageResponse,
} from './listingTypes';

interface ToggleFavoriteArg {
  listingId: string;
  nextFavorited: boolean;
}

interface FavoriteMutationResponse {
  data: {
    listingId: string;
    isFavorited: boolean;
  };
}

interface MyListingsQueryArgs {
  page?: number;
  limit?: number;
}

export const listingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getListings: builder.query<ListingsListResponse, ListingsQueryParams | void>({
      query: (params) => {
        const searchParams = new URLSearchParams();
        if (params) {
          for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== '') {
              searchParams.set(key, String(value));
            }
          }
        }
        const qs = searchParams.toString();
        return qs ? `/listings?${qs}` : '/listings';
      },
      providesTags: (result) =>
        result
          ? [
              ...result.data.items.map((item) => ({
                type: 'Listings' as const,
                id: item.id,
              })),
              { type: 'Listings' as const, id: 'LIST' },
            ]
          : [{ type: 'Listings' as const, id: 'LIST' }],
    }),

    getMyListings: builder.query<ListingsListResponse, MyListingsQueryArgs | void>({
      query: (params) => {
        const page = params?.page ?? 1;
        const limit = params?.limit ?? 50;
        return `/listings/me?page=${page}&limit=${limit}`;
      },
      providesTags: (result) =>
        result
          ? [
              ...result.data.items.map((item) => ({
                type: 'Listings' as const,
                id: item.id,
              })),
              { type: 'Listings' as const, id: 'MINE' },
            ]
          : [{ type: 'Listings' as const, id: 'MINE' }],
    }),

    getListingById: builder.query<ListingDetailResponse, string>({
      query: (id) => `/listings/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Listings', id }],
    }),

    createListing: builder.mutation<ListingMutationResponse, CreateListingPayload>({
      query: (body) => ({
        url: '/listings',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        { type: 'Listings', id: 'LIST' },
        { type: 'Listings', id: 'MINE' },
        'UserProfile',
      ],
    }),

    updateListing: builder.mutation<ListingMutationResponse, UpdateListingPayload>({
      query: ({ id, body }) => ({
        url: `/listings/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Listings', id: 'LIST' },
        { type: 'Listings', id: 'MINE' },
        { type: 'Listings', id },
        'UserProfile',
      ],
    }),

    deleteListing: builder.mutation<DeleteListingResponse, string>({
      query: (id) => ({
        url: `/listings/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Listings', id: 'LIST' },
        { type: 'Listings', id: 'MINE' },
        { type: 'Listings', id },
        { type: 'Favorites', id: 'LIST' },
        'UserProfile',
      ],
    }),

    uploadListingImage: builder.mutation<UploadImageResponse, File>({
      query: (file) => {
        const formData = new FormData();
        formData.append('image', file);
        formData.append('folder', 'listings');
        return {
          url: '/uploads/image',
          method: 'POST',
          body: formData,
        };
      },
    }),

    toggleFavorite: builder.mutation<FavoriteMutationResponse, ToggleFavoriteArg>({
      query: ({ listingId, nextFavorited }) => ({
        url: `/favorites/${listingId}`,
        method: nextFavorited ? 'POST' : 'DELETE',
      }),
      async onQueryStarted(
        { listingId, nextFavorited },
        { dispatch, getState, queryFulfilled }
      ) {
        const state = getState() as Parameters<
          typeof listingsApi.util.selectInvalidatedBy
        >[0];

        const cachedListQueries = listingsApi.util.selectInvalidatedBy(state, [
          { type: 'Listings', id: 'LIST' },
        ]);

        const patches = cachedListQueries
          .filter((entry) => entry.endpointName === 'getListings')
          .map((entry) =>
            dispatch(
              listingsApi.util.updateQueryData(
                'getListings',
                entry.originalArgs as ListingsQueryParams | void,
                (draft) => {
                  const target = draft.data.items.find(
                    (item) => item.id === listingId
                  );
                  if (target) {
                    target.isFavorited = nextFavorited;
                  }
                }
              )
            )
          );

        const detailPatch = dispatch(
          listingsApi.util.updateQueryData(
            'getListingById',
            listingId,
            (draft) => {
              draft.data.listing.isFavorited = nextFavorited;
            }
          )
        );
        patches.push(detailPatch);

        try {
          await queryFulfilled;
        } catch (err: unknown) {
          for (const patch of patches) {
            patch.undo();
          }
          const parsed = parseApiError(
            (err as { error?: unknown })?.error ?? err,
            'Could not update favorite status.'
          );
          dispatch(
            pushToast({
              variant: 'error',
              title: 'Favorite update failed',
              description: parsed.message,
            })
          );
        }
      },
      invalidatesTags: [{ type: 'Favorites', id: 'LIST' }],
    }),
  }),
});

export const {
  useGetListingsQuery,
  useGetMyListingsQuery,
  useGetListingByIdQuery,
  useCreateListingMutation,
  useUpdateListingMutation,
  useDeleteListingMutation,
  useUploadListingImageMutation,
  useToggleFavoriteMutation,
} = listingsApi;