import type {
  BaseQueryApi,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { clearCredentials, setCredentials } from '../features/auth/authSlice';
import type { AuthUser } from '../features/auth/authTypes';
import { createBaseQueryWithReauth } from '../shared/api/baseQueryWithReauth';
import { Avatar } from '../shared/components/Avatar';
import { formatPriceCents } from '../shared/utils/formatPriceCents';

const MOCK_USER: AuthUser = {
  id: '11111111-1111-4111-8111-111111111101',
  email: 'alex.morgan@swaply.demo',
  username: 'alexmorgan',
  firstName: 'Alex',
  lastName: 'Morgan',
  bio: 'Seller',
  avatarUrl: null,
  isDemo: true,
  demoRole: 'SELLER',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('formatPriceCents', () => {
  it('formats whole dollar amounts without trailing decimals', () => {
    expect(formatPriceCents(49900)).toBe('$499');
    expect(formatPriceCents(125000)).toBe('$1,250');
    expect(formatPriceCents(0)).toBe('$0');
  });

  it('formats fractional cents with two decimal places', () => {
    expect(formatPriceCents(49950)).toBe('$499.50');
    expect(formatPriceCents(99)).toBe('$0.99');
  });
});

describe('<Avatar /> fallback behavior', () => {
  it('renders initials when src is null or empty', () => {
    render(
      <Avatar src={null} firstName="Alex" lastName="Morgan" username="alexm" />
    );

    expect(screen.getByRole('img', { name: 'Alex Morgan' })).toHaveTextContent(
      'AM'
    );
  });

  it('falls back to initials cleanly when image fails to load (onError)', () => {
    render(
      <Avatar
        src="https://broken.example.com/missing.png"
        firstName="Maya"
        lastName="Chen"
      />
    );

    const imgEl = document.querySelector('img');
    expect(imgEl).not.toBeNull();

    fireEvent.error(imgEl!);

    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Maya Chen' })).toHaveTextContent(
      'MC'
    );
  });
});

describe('createBaseQueryWithReauth single-flight mutex', () => {
  function createMockApi() {
    const dispatch = vi.fn((action: unknown) => action);
    return {
      dispatch,
      api: {
        dispatch,
        getState: () => ({}),
        extra: undefined,
        endpoint: 'test',
        type: 'query' as const,
        signal: new AbortController().signal,
        abort: vi.fn(),
      } as unknown as BaseQueryApi,
    };
  }

  it('executes /auth/refresh only once across 3 concurrent 401 responses and retries all 3', async () => {
    let tokenRefreshed = false;
    let refreshCallCount = 0;

    const rawBaseQuery = vi.fn(async (args: string | FetchArgs) => {
      const url = typeof args === 'string' ? args : args.url;

      if (url === '/auth/refresh') {
        refreshCallCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 25));
        tokenRefreshed = true;
        return {
          data: {
            data: {
              user: MOCK_USER,
              accessToken: 'fresh-access-token',
            },
          },
        };
      }

      if (!tokenRefreshed) {
        return {
          error: { status: 401, data: { error: { code: 'UNAUTHORIZED' } } } as FetchBaseQueryError,
        };
      }

      return { data: { ok: true, url } };
    });

    const resetCache = vi.fn();
    const wrapped = createBaseQueryWithReauth({
      rawBaseQuery,
      onAuthFailureResetCache: resetCache,
    });

    const { api, dispatch } = createMockApi();

    const results = await Promise.all([
      wrapped('/listings/me', api, {}),
      wrapped('/favorites', api, {}),
      wrapped('/auth/me', api, {}),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(resetCache).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(
      setCredentials({
        user: MOCK_USER,
        accessToken: 'fresh-access-token',
      })
    );
    expect(results).toEqual([
      { data: { ok: true, url: '/listings/me' } },
      { data: { ok: true, url: '/favorites' } },
      { data: { ok: true, url: '/auth/me' } },
    ]);
  });

  it('clears credentials and resets RTK Query cache when refresh fails', async () => {
    const rawBaseQuery = vi.fn(async (args: string | FetchArgs) => {
      const url = typeof args === 'string' ? args : args.url;
      if (url === '/auth/refresh') {
        return {
          error: { status: 401, data: { error: { code: 'TOKEN_REVOKED' } } } as FetchBaseQueryError,
        };
      }
      return {
        error: { status: 401, data: { error: { code: 'UNAUTHORIZED' } } } as FetchBaseQueryError,
      };
    });

    const resetCache = vi.fn();
    const wrapped = createBaseQueryWithReauth({
      rawBaseQuery,
      onAuthFailureResetCache: resetCache,
    });

    const { api, dispatch } = createMockApi();
    const res = await wrapped('/favorites', api, {});

    expect(res.error?.status).toBe(401);
    expect(dispatch).toHaveBeenCalledWith(clearCredentials());
    expect(resetCache).toHaveBeenCalledTimes(1);
  });
});