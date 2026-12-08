import { Router } from 'express';
import { env } from '../../config/env';
import { openAiProvider } from '../../infrastructure/ai/openai.provider';
import { prisma } from '../../infrastructure/db/prisma';
import { asyncHandler } from '../../shared/utils/asyncHandler';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'swaply-api',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

healthRouter.get(
  '/health/ready',
  asyncHandler(async (_req, res) => {
    const aiMode: 'configured' | 'fallback' = openAiProvider.isConfigured()
      ? 'configured'
      : 'fallback';

    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: 'ready',
        service: 'swaply-api',
        database: 'up',
        aiMode,
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
      });
    } catch {
      res.status(503).json({
        status: 'not_ready',
        service: 'swaply-api',
        database: 'down',
        aiMode,
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
      });
    }
  })
);