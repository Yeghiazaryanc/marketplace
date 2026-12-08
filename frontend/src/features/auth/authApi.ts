import { baseApi } from '../../shared/api/baseApi';
import {
  clearCredentials,
  finishBootstrap,
  setCredentials,
} from './authSlice';
import type {
  AuthSessionResponse,
  DemoLoginPayload,
  LoginPayload,
  RegisterPayload,
} from './authTypes';

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<AuthSessionResponse, LoginPayload>({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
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
          dispatch(baseApi.util.invalidateTags(['Listings', 'Favorites']));
        } catch {
          // Handled in UI form
        }
      },
    }),

    register: builder.mutation<AuthSessionResponse, RegisterPayload>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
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
          dispatch(baseApi.util.invalidateTags(['Listings', 'Favorites']));
        } catch {
          // Handled in UI form
        }
      },
    }),

    demoLogin: builder.mutation<AuthSessionResponse, DemoLoginPayload>({
      query: (body) => ({
        url: '/auth/demo',
        method: 'POST',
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
          dispatch(baseApi.util.invalidateTags(['Listings', 'Favorites']));
        } catch {
          // Handled in UI
        }
      },
    }),

    refreshSession: builder.mutation<AuthSessionResponse, void>({
      query: () => ({
        url: '/auth/refresh',
        method: 'POST',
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
          dispatch(finishBootstrap());
        }
      },
    }),

    logout: builder.mutation<{ data: { loggedOut: boolean } }, void>({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } finally {
          dispatch(clearCredentials());
          dispatch(baseApi.util.resetApiState());
        }
      },
    }),

    logoutAll: builder.mutation<{ data: { loggedOutAll: boolean } }, void>({
      query: () => ({
        url: '/auth/logout-all',
        method: 'POST',
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } finally {
          dispatch(clearCredentials());
          dispatch(baseApi.util.resetApiState());
        }
      },
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useDemoLoginMutation,
  useRefreshSessionMutation,
  useLogoutMutation,
  useLogoutAllMutation,
} = authApi;