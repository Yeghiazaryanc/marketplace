import http from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { attachSocketServer } from './infrastructure/socket/socket.server';
import { chatService } from './modules/chat/chat.service';
import {
  createGracefulShutdownHandler,
  registerProcessShutdownHooks,
} from './shared/utils/gracefulShutdown';

const app = createApp();
const httpServer = http.createServer(app);

const io = attachSocketServer(httpServer, {
  resolveConversationPeer: chatService.resolveConversationPeer,
});

httpServer.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV, clientUrl: env.CLIENT_URL },
    'Swaply Backend API + Socket.IO started'
  );
});

const shutdown = createGracefulShutdownHandler({ httpServer, io });
registerProcessShutdownHooks(shutdown, env.NODE_ENV);