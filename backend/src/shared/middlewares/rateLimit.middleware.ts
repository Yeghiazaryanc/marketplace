import { Request, RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../../config/env';

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later.',
    },
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts, please try again in 15 minutes.',
    },
  },
});

export const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'MESSAGE_RATE_LIMIT_EXCEEDED',
      message: 'You are sending messages too quickly. Please wait a moment.',
    },
  },
});

export interface AiLimiterOptions {
  windowMs?: number;
  max?: number;
}

export function createAiLimiter(options: AiLimiterOptions = {}): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1000,
    max: options.max ?? (env.NODE_ENV === 'test' ? 200 : 15),
    standardHeaders: true,
    legacyHeaders: false,
    validate: false,
    keyGenerator: (req: Request): string => {
      if (req.user?.id) {
        return `ai:user:${req.user.id}`;
      }
      return `ai:ip:${req.ip ?? 'unknown'}`;
    },
    message: {
      error: {
        code: 'AI_RATE_LIMIT_EXCEEDED',
        message: 'Too many AI requests. Please wait a few minutes before trying again.',
      },
    },
  });
}

export const aiLimiter = createAiLimiter();