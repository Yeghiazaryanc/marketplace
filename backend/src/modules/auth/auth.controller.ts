import { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { DemoLoginInput, LoginInput, RegisterInput } from './auth.schema';
import { authService, AuthService } from './auth.service';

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

export class AuthController {
  constructor(private readonly service: AuthService = authService) {}

  register = asyncHandler(async (req: Request, res: Response) => {
    const session = await this.service.register(req.body as RegisterInput);
    res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, getRefreshCookieOptions());
    res.status(201).json({
      data: {
        user: session.user,
        accessToken: session.accessToken,
      },
    });
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const session = await this.service.login(req.body as LoginInput);
    res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, getRefreshCookieOptions());
    res.status(200).json({
      data: {
        user: session.user,
        accessToken: session.accessToken,
      },
    });
  });

  demo = asyncHandler(async (req: Request, res: Response) => {
    const session = await this.service.demoLogin(req.body as DemoLoginInput);
    res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, getRefreshCookieOptions());
    res.status(200).json({
      data: {
        user: session.user,
        accessToken: session.accessToken,
      },
    });
  });

  refresh = asyncHandler(async (req: Request, res: Response) => {
    const tokenFromCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    try {
      const session = await this.service.refresh(tokenFromCookie);
      res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, getRefreshCookieOptions());
      res.status(200).json({
        data: {
          user: session.user,
          accessToken: session.accessToken,
        },
      });
    } catch (error: unknown) {
      res.clearCookie(REFRESH_COOKIE_NAME, {
        ...getRefreshCookieOptions(),
        maxAge: undefined,
      });
      throw error;
    }
  });

  logout = asyncHandler(async (_req: Request, res: Response) => {
    res.clearCookie(REFRESH_COOKIE_NAME, {
      ...getRefreshCookieOptions(),
      maxAge: undefined,
    });
    res.status(200).json({
      data: {
        loggedOut: true,
      },
    });
  });

  logoutAll = asyncHandler(async (req: Request, res: Response) => {
    if (req.user) {
      await this.service.logoutAll(req.user.id);
    }
    res.clearCookie(REFRESH_COOKIE_NAME, {
      ...getRefreshCookieOptions(),
      maxAge: undefined,
    });
    res.status(200).json({
      data: {
        loggedOutAll: true,
      },
    });
  });

  me = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const user = await this.service.getMe(userId);
    res.status(200).json({
      data: { user },
    });
  });
}

export const authController = new AuthController();