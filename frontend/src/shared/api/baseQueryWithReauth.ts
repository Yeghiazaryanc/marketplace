import type {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query';
import {
  clearCredentials,
  setCredentials,
} from '../../features/auth/authSlice';
import type { AuthSessionResponse } from '../../features/auth/authTypes';

type RawBaseQuery = BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
>;

interface ReauthFactoryOptions {
  rawBaseQuery: RawBaseQuery;
  onAuthFailureResetCache: (dispatch: (action: unknown) => unknown) => void;
}

function getRequestUrl(args: string | FetchArgs): string {
  return typeof args === 'string' ? args : args.url;
}

const SKIP_REAUTH_ENDPOINTS = [
  '/auth/login',
  '/auth/register',
  '/auth/demo',
  '/auth/refresh',
  '/auth/logout',
];

export function createBaseQueryWithReauth({
  rawBaseQuery,
  onAuthFailureResetCache,
}: ReauthFactoryOptions): RawBaseQuery {
  // Single-flight mutex: concurrent 401s share this single in-flight refresh promise
  let activeRefreshPromise: Promise<boolean> | null = null;

  return async (args, api, extraOptions) => {
    let result = await rawBaseQuery(args, api, extraOptions);

    if (result.error && result.error.status === 401) {
      const requestUrl = getRequestUrl(args);
      const shouldSkip = SKIP_REAUTH_ENDPOINTS.some((endpoint) =>
        requestUrl.includes(endpoint)
      );

      if (shouldSkip) {
        return result;
      }

      if (!activeRefreshPromise) {
        activeRefreshPromise = (async () => {
          const refreshResult = await rawBaseQuery(
            { url: '/auth/refresh', method: 'POST' },
            api,
            extraOptions
          );

          const payload = refreshResult.data as AuthSessionResponse | undefined;
          if (payload?.data?.accessToken && payload.data.user) {
            api.dispatch(
              setCredentials({
                user: payload.data.user,
                accessToken: payload.data.accessToken,
              })
            );
            return true;
          }

          api.dispatch(clearCredentials());
          onAuthFailureResetCache(api.dispatch);
          return false;
        })().finally(() => {
          activeRefreshPromise = null;
        });
      }

      const refreshed = await activeRefreshPromise;
      if (refreshed) {
        result = await rawBaseQuery(args, api, extraOptions);
      }
    }

    return result;
  };
}