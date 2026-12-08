import { NextFunction, Request, Response } from 'express';
import { prisma } from '../../infrastructure/db/prisma';
import { AppError } from '../errors/AppError';
import { verifyAccessToken } from '../utils/jwt';

export interface AuthenticatedUser {
  id: string;
  tokenVersion: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

async function resolveAuthenticatedUser(authHeader: string | undefined): Promise<AuthenticatedUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return null;
  }

  const payload = verifyAccessToken(token);

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, tokenVersion: true },
  });

  if (!user || user.tokenVersion !== payload.tokenVersion) {
    return null;
  }

  return {
    id: user.id,
    tokenVersion: user.tokenVersion,
  };
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw AppError.unauthorized('Missing or malformed Bearer token');
    }

    const user = await resolveAuthenticatedUser(authHeader);
    if (!user) {
      throw AppError.unauthorized('Session has been revoked or expired');
    }

    req.user = user;
    next();
  } catch (error: unknown) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(AppError.unauthorized('Invalid or expired access token'));
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await resolveAuthenticatedUser(req.headers.authorization);
    if (user) {
      req.user = user;
    }
  } catch {
    // Public endpoint: invalid/expired optional tokens degrade cleanly to anonymous access
    req.user = undefined;
  }
  next();
}