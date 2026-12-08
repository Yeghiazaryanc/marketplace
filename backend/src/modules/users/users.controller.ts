import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { getRefreshCookieOptions, REFRESH_COOKIE_NAME } from '../../shared/utils/cookies';
import { ChangePasswordInput, UpdateProfileInput, UsernameParam } from './users.schema';
import { usersService, UsersService } from './users.service';

export class UsersController {
  constructor(private readonly service: UsersService = usersService) {}

  getPublicProfile = asyncHandler(async (req: Request, res: Response) => {
    const { username } = req.validatedParams as UsernameParam;
    const profile = await this.service.getPublicProfile(username);
    res.status(200).json({
      data: profile,
    });
  });

  updateMe = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const user = await this.service.updateMyProfile(userId, req.body as UpdateProfileInput);
    res.status(200).json({
      data: { user },
    });
  });

  changePassword = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const result = await this.service.changeMyPassword(
      userId,
      req.body as ChangePasswordInput
    );

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

    res.status(200).json({
      data: {
        user: result.user,
        accessToken: result.accessToken,
        message: 'Password updated successfully',
      },
    });
  });
}

export const usersController = new UsersController();