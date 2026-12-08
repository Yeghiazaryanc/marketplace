import { DemoRole, PrismaClient, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';
import { AppError } from '../../shared/errors/AppError';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../shared/utils/jwt';
import { DemoLoginInput, LoginInput, RegisterInput } from './auth.schema';

export interface UserProfileDto {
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

export interface AuthSessionResult {
  user: UserProfileDto;
  accessToken: string;
  refreshToken: string;
}

function toUserProfileDto(user: User): UserProfileDto {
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

export class AuthService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    const normalizedEmail = input.email.toLowerCase();
    const normalizedUsername = input.username.toLowerCase();

    const existing = await this.db.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { username: normalizedUsername }],
      },
      select: { email: true, username: true },
    });

    if (existing) {
      const takenFields: string[] = [];
      if (existing.email === normalizedEmail) takenFields.push('email');
      if (existing.username === normalizedUsername) takenFields.push('username');

      throw AppError.conflict(
        `${takenFields.join(' and ')} already in use`,
        { fields: takenFields }
      );
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await this.db.user.create({
      data: {
        email: normalizedEmail,
        username: normalizedUsername,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        bio: input.bio ?? '',
        isDemo: false,
        demoRole: null,
      },
    });

    return {
      user: toUserProfileDto(user),
      accessToken: signAccessToken(user.id, user.tokenVersion),
      refreshToken: signRefreshToken(user.id, user.tokenVersion),
    };
  }

  async login(input: LoginInput): Promise<AuthSessionResult> {
    const normalizedEmail = input.email.toLowerCase();

    const user = await this.db.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    return {
      user: toUserProfileDto(user),
      accessToken: signAccessToken(user.id, user.tokenVersion),
      refreshToken: signRefreshToken(user.id, user.tokenVersion),
    };
  }

  async demoLogin(input: DemoLoginInput): Promise<AuthSessionResult> {
    const demoUser = await this.db.user.findFirst({
      where: {
        isDemo: true,
        demoRole: input.role as DemoRole,
      },
    });

    if (!demoUser) {
      throw AppError.notFound(`Demo ${input.role.toLowerCase()} account is not seeded`);
    }

    return {
      user: toUserProfileDto(demoUser),
      accessToken: signAccessToken(demoUser.id, demoUser.tokenVersion),
      refreshToken: signRefreshToken(demoUser.id, demoUser.tokenVersion),
    };
  }

  async refresh(refreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!refreshToken) {
      throw AppError.unauthorized('Refresh token missing', 'MISSING_REFRESH_TOKEN');
    }

    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw AppError.unauthorized('Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
    }

    const user = await this.db.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || user.tokenVersion !== payload.tokenVersion) {
      throw AppError.unauthorized('Refresh token has been revoked', 'TOKEN_REVOKED');
    }

    return {
      user: toUserProfileDto(user),
      accessToken: signAccessToken(user.id, user.tokenVersion),
      refreshToken: signRefreshToken(user.id, user.tokenVersion),
    };
  }

  async logoutAll(userId: string): Promise<void> {
    await this.db.user.update({
      where: { id: userId },
      data: {
        tokenVersion: {
          increment: 1,
        },
      },
    });
  }

  async getMe(userId: string): Promise<UserProfileDto> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw AppError.notFound('User not found');
    }

    return toUserProfileDto(user);
  }
}

export const authService = new AuthService();