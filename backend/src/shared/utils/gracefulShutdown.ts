import http from 'node:http';
import { logger } from '../../config/logger';
import { disconnectPrisma } from '../../infrastructure/db/prisma';
import { closeSocketServer, TypedSocketServer } from '../../infrastructure/socket/socket.server';

export interface GracefulShutdownDeps {
  httpServer: http.Server;
  io: TypedSocketServer;
  closeSocket?: (io: TypedSocketServer) => Promise<void>;
  disconnectDb?: () => Promise<void>;
  timeoutMs?: number;
  exitProcess?: (code: number) => void;
}

export function createGracefulShutdownHandler(deps: GracefulShutdownDeps) {
  const closeSocket = deps.closeSocket ?? closeSocketServer;
  const disconnectDb = deps.disconnectDb ?? disconnectPrisma;
  const timeoutMs = deps.timeoutMs ?? 10_000;
  const exitProcess = deps.exitProcess ?? ((code: number) => process.exit(code));

  let shuttingDown = false;

  return async function shutdown(signal: string): Promise<void> {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.warn({ signal }, 'Graceful shutdown initiated');

    const forceTimer = setTimeout(() => {
      logger.error({ timeoutMs }, 'Forcing process exit after shutdown timeout');
      exitProcess(1);
    }, timeoutMs);
    forceTimer.unref();

    // 1. Stop accepting new HTTP connections
    await new Promise<void>((resolve) => {
      deps.httpServer.close(() => {
        logger.info('HTTP server closed');
        resolve();
      });
    });

    // 2. Close active Socket.IO connections cleanly
    try {
      await closeSocket(deps.io);
      logger.info('Socket.IO server closed');
    } catch (err: unknown) {
      logger.error({ err }, 'Error while closing Socket.IO server');
    }

    // 3. Disconnect Prisma / database pool
    try {
      await disconnectDb();
      logger.info('Database connection closed');
    } catch (err: unknown) {
      logger.error({ err }, 'Error while disconnecting database');
    }

    clearTimeout(forceTimer);
    exitProcess(0);
  };
}

export function registerProcessShutdownHooks(
  shutdown: (signal: string) => Promise<void>,
  nodeEnv: string = process.env.NODE_ENV ?? 'development'
): void {
  if (nodeEnv === 'test') return;

  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
}