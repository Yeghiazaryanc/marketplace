import { DemoRole, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { AppError } from '../../shared/errors/AppError';
import { signAccessToken, signRefreshToken } from '../../shared/utils/jwt';
import { ChangePasswordInput, UpdateProfileInput } from './users.schema';
import {
  PublicProfileAggregate,
  UpdateUserFields,
  usersRepository,
  UsersRepository,
} from './users.repository';

export interface MyProfileDto {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  bio: string | null;
  avatarUrl: string | null;
  isDemo: boolean;
  demoRole: DemoRole | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PasswordChangeResult {
  user: MyProfileDto;
  accessToken: string;
  refreshToken: string;
}

function toMyProfileDto(user: User): MyProfileDto {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    firstName: user.firstName,
    lastName: user.lastName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    isDemo: user.isDemo,
    demoRole: user.demoRole,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class UsersService {
  constructor(private readonly repository: UsersRepository = usersRepository) {}

  async getPublicProfile(username: string): Promise<PublicProfileAggregate> {
    const profile = await this.repository.findPublicProfileByUsername(username);
    if (!profile) {
      throw AppError.notFound('User not found');
    }
    return profile;
  }

  async updateMyProfile(userId: string, input: UpdateProfileInput): Promise<MyProfileDto> {
    const currentUser = await this.repository.findById(userId);
    if (!currentUser) {
      throw AppError.notFound('User not found');
    }

    if (input.email !== undefined) {
      if (currentUser.isDemo) {
        throw AppError.forbidden('Demo account credentials cannot be modified');
      }
      throw AppError.badRequest('Email cannot be changed through this endpoint');
    }

    const updateData: UpdateUserFields = {};

    if (input.firstName !== undefined) updateData.firstName = input.firstName;
    if (input.lastName !== undefined) updateData.lastName = input.lastName;
    if (input.bio !== undefined) updateData.bio = input.bio;
    if (input.avatarUrl !== undefined) updateData.avatarUrl = input.avatarUrl;

    if (input.username !== undefined) {
      const normalizedUsername = input.username.toLowerCase();
      if (normalizedUsername !== currentUser.username) {
        const conflict = await this.repository.findByUsernameExcludingId(
          normalizedUsername,
          userId
        );
        if (conflict) {
          throw AppError.conflict('Username is already in use', {
            fields: ['username'],
          });
        }
        updateData.username = normalizedUsername;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return toMyProfileDto(currentUser);
    }

    const updated = await this.repository.updateProfile(userId, updateData);
    return toMyProfileDto(updated);
  }

  async changeMyPassword(
    userId: string,
    input: ChangePasswordInput
  ): Promise<PasswordChangeResult> {
    const user = await this.repository.findById(userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }

    // Demo Account Guard: protect demo credentials from being locked out
    if (user.isDemo) {
      throw AppError.forbidden('Demo account credentials cannot be modified');
    }

    const isCurrentValid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      throw AppError.unauthorized('Current password is incorrect', 'INVALID_CREDENTIALS');
    }

    const newHash = await bcrypt.hash(input.newPassword, 12);
    const updatedUser = await this.repository.updatePasswordAndBumpTokenVersion(userId, newHash);

    return {
      user: toMyProfileDto(updatedUser),
      accessToken: signAccessToken(updatedUser.id, updatedUser.tokenVersion),
      refreshToken: signRefreshToken(updatedUser.id, updatedUser.tokenVersion),
    };
  }
}

export const usersService = new UsersService();