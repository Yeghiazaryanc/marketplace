import { baseApi } from '../../shared/api/baseApi';
import { setCredentials, updateUser } from '../auth/authSlice';
import type { UploadImageResponse } from '../listings/listingTypes';
import type {
  ChangePasswordPayload,
  ChangePasswordResponse,
  PublicProfileResponse,
  UpdateProfilePayload,
  UpdateProfileResponse,
} from './accountTypes';

export const accountApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPublicProfile: builder.query<PublicProfileResponse, string>({
      query: (username) => `/users/${encodeURIComponent(username)}`,
      providesTags: (_result, _error, username) => [
        { type: 'UserProfile', id: username.toLowerCase() },
        'UserProfile',
      ],
    }),

    updateMyProfile: builder.mutation<
      UpdateProfileResponse,
      UpdateProfilePayload
    >({
      query: (body) => ({
        url: '/users/me',
        method: 'PATCH',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(updateUser(data.data.user));
        } catch {
          // Handled in UI form
        }
      },
      invalidatesTags: ['UserProfile', { type: 'Listings', id: 'LIST' }],
    }),

    changeMyPassword: builder.mutation<
      ChangePasswordResponse,
      ChangePasswordPayload
    >({
      query: (body) => ({
        url: '/users/me/password',
        method: 'PATCH',
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            setCredentials({
              user: data.data.user,
              accessToken: data.data.accessToken,
            })
          );
        } catch {
          // Handled in UI form
        }
      },
    }),

    uploadAvatar: builder.mutation<UploadImageResponse, File>({
      query: (file) => {
        const formData = new FormData();
        formData.append('image', file);
        formData.append('folder', 'avatars');
        return {
          url: '/uploads/image',
          method: 'POST',
          body: formData,
        };
      },
    }),
  }),
});

export const {
  useGetPublicProfileQuery,
  useUpdateMyProfileMutation,
  useChangeMyPasswordMutation,
  useUploadAvatarMutation,
} = accountApi;