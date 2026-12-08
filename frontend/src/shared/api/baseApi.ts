import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { AuthState } from '../../features/auth/authSlice';
import { createBaseQueryWithReauth } from './baseQueryWithReauth';

interface RootStateWithAuth {
  auth: AuthState;
}

export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim() || 'http://localhost:4001/api/v1';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootStateWithAuth).auth.accessToken;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

const baseQueryWithReauth = createBaseQueryWithReauth({
  rawBaseQuery,
  onAuthFailureResetCache: (dispatch) => {
    dispatch(baseApi.util.resetApiState());
  },
});

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'Auth',
    'Listings',
    'Favorites',
    'UserProfile',
    'Orders',
    'Reviews',
    'Conversations',
    'Messages',
    'Notifications',
  ],
  endpoints: () => ({}),
});