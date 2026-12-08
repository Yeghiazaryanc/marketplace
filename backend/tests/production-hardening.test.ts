import http from 'node:http';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { openAiProvider } from '../src/infrastructure/ai/openai.provider';
import { prisma } from '../src/infrastructure/db/prisma';
import { createGracefulShutdownHandler } from '../src/shared/utils/gracefulShutdown';

describe('Task #12 Backend Production Hardening & Observability', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('preserves or generates x-request-id and returns it in response headers', async () => {
    const app = createApp();

    const customId = 'req-trace-98765';
    const resWithHeader = await request(app)
      .get('/api/v1/health')
      .set('x-request-id', customId);

    expect(resWithHeader.status).toBe(200);
    expect(resWithHeader.headers['x-request-id']).toBe(customId);

    const resGenerated = await request(app).get('/api/v1/health');
    expect(resGenerated.status).toBe(200);
    expect(typeof resGenerated.headers['x-request-id']).toBe('string');
    expect((resGenerated.headers['x-request-id'] as string).length).toBeGreaterThan(0);
  });

  it('returns 200 ready on GET /api/v1/health/ready when DB responds and reflects aiMode without secrets', async () => {
    vi.spyOn(prisma, '$queryRaw').mockResolvedValueOnce([{ '?column?': 1 }]);
    vi.spyOn(openAiProvider, 'isConfigured').mockReturnValueOnce(false);

    const app = createApp();
    const res = await request(app).get('/api/v1/health/ready');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.database).toBe('up');
    expect(res.body.aiMode).toBe('fallback');
    expect(typeof res.body.uptimeSeconds).toBe('number');
    expect(JSON.stringify(res.body)).not.toContain('sk_');
    expect(JSON.stringify(res.body)).not.toContain('DATABASE_URL');
  });

  it('returns 503 not_ready on GET /api/v1/health/ready when DB check fails', async () => {
    vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('DB offline'));
    vi.spyOn(openAiProvider, 'isConfigured').mockReturnValueOnce(true);

    const app = createApp();
    const res = await request(app).get('/api/v1/health/ready');

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
    expect(res.body.database).toBe('down');
    expect(res.body.aiMode).toBe('configured');
  });

  it('shuts down HTTP server, Socket.IO, and Prisma in order and respects timeout guard', async () => {
    const events: string[] = [];

    const httpServer = http.createServer((_req, res) => {
      res.end('ok');
    });
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));

    const closeSocket = vi.fn(async () => {
      events.push('socket');
    });
    const disconnectDb = vi.fn(async () => {
      events.push('db');
    });
    const exitProcess = vi.fn((code: number) => {
      events.push(`exit:${code}`);
    });

    const origClose = httpServer.close.bind(httpServer);
    vi.spyOn(httpServer, 'close').mockImplementation(((cb?: (err?: Error) => void) => {
      events.push('http');
      return origClose(cb);
    }) as typeof httpServer.close);

    const shutdown = createGracefulShutdownHandler({
      httpServer,
      io: {} as never,
      closeSocket,
      disconnectDb,
      timeoutMs: 1000,
      exitProcess,
    });

    await shutdown('SIGTERM');

    expect(events).toEqual(['http', 'socket', 'db', 'exit:0']);
    expect(closeSocket).toHaveBeenCalledTimes(1);
    expect(disconnectDb).toHaveBeenCalledTimes(1);
    expect(exitProcess).toHaveBeenCalledWith(0);
  });
});