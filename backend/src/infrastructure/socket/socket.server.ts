import { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { prisma as defaultPrisma } from '../db/prisma';
import { verifyAccessToken } from '../../shared/utils/jwt';
import {
  ClientToServerEvents,
  RealtimeEmitter,
  ServerToClientEvents,
  SocketData,
} from './socket.types';

export type TypedSocketServer = SocketIOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

export type SocketUserLookup = (
  userId: string
) => Promise<{ id: string; tokenVersion: number } | null>;

export type ConversationPeerResolver = (
  conversationId: string,
  userId: string
) => Promise<string | null>;

export interface AttachSocketOptions {
  userLookup?: SocketUserLookup;
  resolveConversationPeer?: ConversationPeerResolver;
}

const typingPayloadSchema = z.object({
  conversationId: z.string().uuid(),
});

export function getUserRoom(userId: string): string {
  return `user:${userId}`;
}

class SocketRealtimeEmitter implements RealtimeEmitter {
  private io: TypedSocketServer | null = null;

  attach(io: TypedSocketServer): void {
    this.io = io;
  }

  detach(io?: TypedSocketServer): void {
    if (!io || this.io === io) {
      this.io = null;
    }
  }

  emitToUser<K extends keyof ServerToClientEvents>(
    userId: string,
    event: K,
    payload: Parameters<ServerToClientEvents[K]>[0]
  ): void {
    if (!this.io) return;

    try {
      const emitter = this.io.to(getUserRoom(userId));
      // Typed dispatch across the ServerToClientEvents union
      (emitter.emit as (ev: K, arg: Parameters<ServerToClientEvents[K]>[0]) => boolean)(
        event,
        payload
      );
    } catch (error: unknown) {
      logger.warn(
        { err: error, userId, event },
        'Best-effort socket emit failed'
      );
    }
  }
}

export const realtimeEmitter = new SocketRealtimeEmitter();

const defaultUserLookup: SocketUserLookup = async (userId: string) => {
  return defaultPrisma.user.findUnique({
    where: { id: userId },
    select: { id: true, tokenVersion: true },
  });
};

export function attachSocketServer(
  httpServer: HttpServer,
  options: AttachSocketOptions = {}
): TypedSocketServer {
  const userLookup = options.userLookup ?? defaultUserLookup;
  const resolveConversationPeer = options.resolveConversationPeer;

  const io: TypedSocketServer = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  // Strict JWT Auth Middleware: reads token ONLY from handshake.auth.token (never query string)
  io.use(async (socket, next) => {
    try {
      const authObj = socket.handshake.auth as Record<string, unknown> | undefined;
      const rawToken =
        authObj && typeof authObj.token === 'string' ? authObj.token.trim() : '';

      if (!rawToken) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      const payload = verifyAccessToken(rawToken);
      const user = await userLookup(payload.sub);

      if (!user || user.tokenVersion !== payload.tokenVersion) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      socket.data.userId = user.id;
      socket.data.tokenVersion = user.tokenVersion;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    const room = getUserRoom(userId);
    void socket.join(room);

    logger.debug({ socketId: socket.id, userId }, 'Socket connected');

    const handleTyping = async (
      eventName: 'typing:start' | 'typing:stop',
      rawPayload: unknown
    ): Promise<void> => {
      if (!resolveConversationPeer) return;

      const parsed = typingPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      try {
        // IDOR check: relay typing ONLY if sender is a verified participant of this conversation
        const peerId = await resolveConversationPeer(
          parsed.data.conversationId,
          userId
        );
        if (!peerId) return;

        io.to(getUserRoom(peerId)).emit(eventName, {
          conversationId: parsed.data.conversationId,
          userId,
        });
      } catch (error: unknown) {
        logger.warn(
          { err: error, userId, conversationId: parsed.data.conversationId },
          'Failed to process typing event'
        );
      }
    };

    socket.on('typing:start', (payload) => {
      void handleTyping('typing:start', payload);
    });

    socket.on('typing:stop', (payload) => {
      void handleTyping('typing:stop', payload);
    });

    socket.on('disconnect', (reason) => {
      logger.debug({ socketId: socket.id, userId, reason }, 'Socket disconnected');
    });
  });

  realtimeEmitter.attach(io);
  return io;
}

export async function closeSocketServer(io: TypedSocketServer): Promise<void> {
  realtimeEmitter.detach(io);
  await new Promise<void>((resolve) => {
    io.close(() => {
      resolve();
    });
  });
}