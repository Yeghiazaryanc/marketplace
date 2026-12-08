import { CookieOptions } from 'express';
import { env } from '../../config/env';

export const REFRESH_COOKIE_NAME = 'swaply_refresh_token';

export function getRefreshCookieOptions(): CookieOptions {
  const isProduction = env.NODE_ENV === 'production';
  const sameSite: CookieOptions['sameSite'] = isProduction ? env.COOKIE_SAME_SITE : 'lax';

  return {
    httpOnly: true,
    secure: isProduction || sameSite === 'none',
    sameSite,
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}