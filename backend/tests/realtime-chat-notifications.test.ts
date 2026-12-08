import http from 'node:http';
import { AddressInfo } from 'node:net';
import {
  Conversation,
  Listing,
  ListingCategory,
  ListingCondition,
  ListingStatus,
  Message,
  Notification,
  NotificationType,
  Order,
  OrderStatus,
  Prisma,
  PrismaClient,
  User,
} from '@prisma/client';
import { io as createClientSocket, Socket } from 'socket.io-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { prisma as realPrisma } from '../src/infrastructure/db/prisma';
import {
  attachSocketServer,
  closeSocketServer,
  realtimeEmitter,
  TypedSocketServer,
} from '../src/infrastructure/socket/socket.server';
import {
  ClientToServerEvents,
  MessageNewEventPayload,
  MessagesReadEventPayload,
  NotificationNewEventPayload,
  ServerToClientEvents,
  TypingEventPayload,
} from '../src/infrastructure/socket/socket.types';
import {
  ParsedStripeWebhookEvent,
  StripePaymentProvider,
} from '../src/infrastructure/stripe/stripe.service';
import { chatRepository } from '../src/modules/chat/chat.repository';
import { chatService } from '../src/modules/chat/chat.service';
import { notificationsRepository } from '../src/modules/notifications/notifications.repository';
import { notificationsService } from '../src/modules/notifications/notifications.service';
import { ordersRepository } from '../src/modules/orders/orders.repository';
import { ordersService } from '../src/modules/orders/orders.service';
import { reviewsRepository } from '../src/modules/reviews/reviews.repository';
import { reviewsService } from '../src/modules/reviews/reviews.service';
import { signAccessToken } from '../src/shared/utils/jwt';

type TestClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const USERS = {
  seller: '11111111-1111-4111-8111-111111111101',
  buyer: '11111111-1111-4111-8111-111111111102',
  outsider: '11111111-1111-4111-8111-111111111103',
};

const LISTING_ID = '22222222-2222-4222-8222-222222222201';

function createRealtimeStub() {
  let seq = 1;
  let timeTick = Date.now();
  const nextDate = () => new Date((timeTick += 1000));

  const users: User[] = [
    {
      id: USERS.seller,
      email: 'seller@swaply.test',
      username: 'alex_seller',
      passwordHash: 'hash',
      firstName: 'Alex',
      lastName: 'Morgan',
      bio: '',
      avatarUrl: null,
      isDemo: false,
      demoRole: null,
      tokenVersion: 2,
      createdAt: nextDate(),
      updatedAt: nextDate(),
    },
    {
      id: USERS.buyer,
      email: 'buyer@swaply.test',
      username: 'maya_buyer',
      passwordHash: 'hash',
      firstName: 'Maya',
      lastName: 'Chen',
      bio: '',
      avatarUrl: null,
      isDemo: false,
      demoRole: null,
      tokenVersion: 0,
      createdAt: nextDate(),
      updatedAt: nextDate(),
    },
    {
      id: USERS.outsider,
      email: 'outsider@swaply.test',
      username: 'outsider_u',
      passwordHash: 'hash',
      firstName: 'Sam',
      lastName: 'Outside',
      bio: '',
      avatarUrl: null,
      isDemo: false,
      demoRole: null,
      tokenVersion: 0,
      createdAt: nextDate(),
      updatedAt: nextDate(),
    },
  ];

  const listings: Listing[] = [
    {
      id: LISTING_ID,
      sellerId: USERS.seller,
      title: 'Studio Headphones',
      description: 'Wireless over-ear headphones',
      priceCents: 18900,
      category: ListingCategory.ELECTRONICS,
      condition: ListingCondition.LIKE_NEW,
      status: ListingStatus.AVAILABLE,
      reservedUntil: null,
      reservedById: null,
      images: ['https://res.cloudinary.com/demo/headphones.jpg'],
      createdAt: nextDate(),
      updatedAt: nextDate(),
    },
  ];

  const conversations: Conversation[] = [];
  const messages: Message[] = [];
  const notifications: Notification[] = [];
  const orders: Order[] = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      listingId: LISTING_ID,
      buyerId: USERS.buyer,
      sellerId: USERS.seller,
      amountCents: 18900,
      status: OrderStatus.PENDING,
      stripeSessionId: 'cs_test_realtime_01',
      stripeCheckoutUrl: 'https://checkout.stripe.test/realtime',
      idempotencyKey: 'idem-realtime-01',
      createdAt: nextDate(),
      updatedAt: nextDate(),
    },
  ];
  const reviews: Array<{
    id: string;
    orderId: string;
    reviewerId: string;
    targetUserId: string;
    rating: number;
    comment: string | null;
    createdAt: Date;
  }> = [];

  const hydrateConversation = (c: Conversation) => {
    const listing = listings.find((l) => l.id === c.listingId)!;
    const buyer = users.find((u) => u.id === c.buyerId)!;
    const seller = users.find((u) => u.id === c.sellerId)!;
    const lastMessages = messages
      .filter((m) => m.conversationId === c.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 1);

    return {
      ...c,
      listing: {
        id: listing.id,
        title: listing.title,
        priceCents: listing.priceCents,
        status: listing.status,
        images: listing.images,
      },
      buyer: {
        id: buyer.id,
        username: buyer.username,
        firstName: buyer.firstName,
        lastName: buyer.lastName,
        avatarUrl: buyer.avatarUrl,
      },
      seller: {
        id: seller.id,
        username: seller.username,
        firstName: seller.firstName,
        lastName: seller.lastName,
        avatarUrl: seller.avatarUrl,
      },
      messages: lastMessages,
    };
  };

  const txClient = {
    $queryRaw: async (_strings: TemplateStringsArray, listingId: string) => {
      const found = listings.find((l) => l.id === listingId);
      if (!found) return [];
      return [
        {
          id: found.id,
          seller_id: found.sellerId,
          title: found.title,
          price_cents: found.priceCents,
          status: found.status,
          reserved_until: found.reservedUntil,
          reserved_by_id: found.reservedById,
          images: found.images,
        },
      ];
    },
    user: {
      findUnique: async ({ where }: { where: { id?: string } }) =>
        users.find((u) => u.id === where.id) ?? null,
    },
    listing: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        listings.find((l) => l.id === where.id) ?? null,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Listing>;
      }) => {
        const found = listings.find((l) => l.id === where.id)!;
        Object.assign(found, data, { updatedAt: nextDate() });
        return found;
      },
    },
    conversation: {
      findUnique: async ({
        where,
        select,
      }: {
        where: {
          id?: string;
          listingId_buyerId_sellerId?: {
            listingId: string;
            buyerId: string;
            sellerId: string;
          };
        };
        select?: Record<string, unknown>;
      }) => {
        const found = where.id
          ? conversations.find((c) => c.id === where.id) ?? null
          : where.listingId_buyerId_sellerId
            ? conversations.find(
                (c) =>
                  c.listingId === where.listingId_buyerId_sellerId!.listingId &&
                  c.buyerId === where.listingId_buyerId_sellerId!.buyerId &&
                  c.sellerId === where.listingId_buyerId_sellerId!.sellerId
              ) ?? null
            : null;
        if (!found) return null;
        return select ? hydrateConversation(found) : found;
      },
      create: async ({
        data,
      }: {
        data: { listingId: string; buyerId: string; sellerId: string };
      }) => {
        const now = nextDate();
        const created: Conversation = {
          id: `55555555-5555-4555-8555-${String(seq++).padStart(12, '0')}`,
          listingId: data.listingId,
          buyerId: data.buyerId,
          sellerId: data.sellerId,
          createdAt: now,
          updatedAt: now,
        };
        conversations.push(created);
        return hydrateConversation(created);
      },
      findMany: async ({
        where,
      }: {
        where: { OR: Array<{ buyerId?: string; sellerId?: string }> };
      }) => {
        const uid = where.OR[0]?.buyerId ?? where.OR[1]?.sellerId;
        return conversations
          .filter((c) => c.buyerId === uid || c.sellerId === uid)
          .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
          .map(hydrateConversation);
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { updatedAt: Date };
      }) => {
        const found = conversations.find((c) => c.id === where.id)!;
        found.updatedAt = data.updatedAt;
        return found;
      },
    },
    message: {
      groupBy: async ({
        where,
      }: {
        where: {
          conversationId: { in: string[] };
          senderId: { not: string };
          readAt: null;
        };
      }) => {
        const counts = new Map<string, number>();
        for (const m of messages) {
          if (
            where.conversationId.in.includes(m.conversationId) &&
            m.senderId !== where.senderId.not &&
            m.readAt === null
          ) {
            counts.set(m.conversationId, (counts.get(m.conversationId) ?? 0) + 1);
          }
        }
        return Array.from(counts.entries()).map(([conversationId, count]) => ({
          conversationId,
          _count: { _all: count },
        }));
      },
      findFirst: async ({
        where,
      }: {
        where: { id: string; conversationId: string };
      }) =>
        messages.find(
          (m) => m.id === where.id && m.conversationId === where.conversationId
        ) ?? null,
      findMany: async ({
        where,
        take,
        cursor,
        skip,
      }: {
        where: { conversationId: string };
        take: number;
        cursor?: { id: string };
        skip?: number;
      }) => {
        const ordered = messages
          .filter((m) => m.conversationId === where.conversationId)
          .sort(
            (a, b) =>
              b.createdAt.getTime() - a.createdAt.getTime() ||
              b.id.localeCompare(a.id)
          );

        let startIndex = 0;
        if (cursor) {
          const idx = ordered.findIndex((m) => m.id === cursor.id);
          if (idx >= 0) {
            startIndex = idx + (skip ?? 0);
          }
        }
        return ordered.slice(startIndex, startIndex + take);
      },
      create: async ({
        data,
      }: {
        data: { conversationId: string; senderId: string; content: string };
      }) => {
        const created: Message = {
          id: `66666666-6666-4666-8666-${String(seq++).padStart(12, '0')}`,
          conversationId: data.conversationId,
          senderId: data.senderId,
          content: data.content,
          readAt: null,
          createdAt: nextDate(),
        };
        messages.push(created);
        return created;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: {
          conversationId: string;
          senderId: { not: string };
          readAt: null;
        };
        data: { readAt: Date };
      }) => {
        let count = 0;
        for (const m of messages) {
          if (
            m.conversationId === where.conversationId &&
            m.senderId !== where.senderId.not &&
            m.readAt === null
          ) {
            m.readAt = data.readAt;
            count++;
          }
        }
        return { count };
      },
    },
    notification: {
      create: async ({
        data,
      }: {
        data: {
          userId: string;
          type: NotificationType;
          title: string;
          body: string;
          metadata?: Prisma.InputJsonValue;
        };
      }) => {
        const created: Notification = {
          id: `77777777-7777-4777-8777-${String(seq++).padStart(12, '0')}`,
          userId: data.userId,
          type: data.type,
          title: data.title,
          body: data.body,
          metadata: (data.metadata ?? null) as Prisma.JsonValue,
          isRead: false,
          createdAt: nextDate(),
        };
        notifications.push(created);
        return created;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        notifications.find((n) => n.id === where.id) ?? null,
      findMany: async ({
        where,
        skip = 0,
        take = 20,
      }: {
        where: { userId: string; isRead?: boolean };
        skip?: number;
        take?: number;
      }) =>
        notifications
          .filter(
            (n) =>
              n.userId === where.userId &&
              (where.isRead === undefined || n.isRead === where.isRead)
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take),
      count: async ({
        where,
      }: {
        where: { userId: string; isRead?: boolean };
      }) =>
        notifications.filter(
          (n) =>
            n.userId === where.userId &&
            (where.isRead === undefined || n.isRead === where.isRead)
        ).length,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { isRead: boolean };
      }) => {
        const found = notifications.find((n) => n.id === where.id)!;
        found.isRead = data.isRead;
        return found;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: {
          userId: string;
          type?: NotificationType;
          isRead?: boolean;
          metadata?: { path: string[]; equals: string };
        };
        data: { isRead: boolean };
      }) => {
        let count = 0;
        for (const n of notifications) {
          const matchesUser = n.userId === where.userId;
          const matchesType = !where.type || n.type === where.type;
          const matchesRead =
            where.isRead === undefined || n.isRead === where.isRead;
          const matchesMeta =
            !where.metadata ||
            (typeof n.metadata === 'object' &&
              n.metadata !== null &&
              !Array.isArray(n.metadata) &&
              (n.metadata as Record<string, unknown>)[
                where.metadata.path[0] ?? ''
              ] === where.metadata.equals);

          if (matchesUser && matchesType && matchesRead && matchesMeta) {
            n.isRead = data.isRead;
            count++;
          }
        }
        return { count };
      },
    },
    order: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; stripeSessionId?: string };
      }) =>
        (where.id ? orders.find((o) => o.id === where.id) : undefined) ??
        (where.stripeSessionId
          ? orders.find((o) => o.stripeSessionId === where.stripeSessionId)
          : undefined) ??
        null,
      findFirst: async () => null,
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Order>;
      }) => {
        const found = orders.find((o) => o.id === where.id)!;
        Object.assign(found, data, { updatedAt: nextDate() });
        return found;
      },
    },
    review: {
      findUnique: async ({ where }: { where: { orderId: string } }) =>
        reviews.find((r) => r.orderId === where.orderId) ?? null,
      create: async ({
        data,
      }: {
        data: {
          orderId: string;
          reviewerId: string;
          targetUserId: string;
          rating: number;
          comment: string | null;
        };
      }) => {
        const created = {
          ...data,
          id: `88888888-8888-4888-8888-${String(seq++).padStart(12, '0')}`,
          createdAt: nextDate(),
        };
        reviews.push(created);
        const reviewer = users.find((u) => u.id === created.reviewerId)!;
        return {
          ...created,
          reviewer: {
            id: reviewer.id,
            username: reviewer.username,
            firstName: reviewer.firstName,
            lastName: reviewer.lastName,
            avatarUrl: reviewer.avatarUrl,
          },
        };
      },
    },
  };

  const stub = {
    ...txClient,
    $transaction: async <T>(fn: (tx: typeof txClient) => Promise<T>): Promise<T> =>
      fn(txClient),
  };

  return {
    db: stub as unknown as PrismaClient,
    users,
    conversations,
    messages,
    notifications,
    orders,
  };
}

function waitForSocketEvent<T>(
  socket: TestClientSocket,
  event: keyof ServerToClientEvents,
  timeoutMs = 2500
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event "${String(event)}"`));
    }, timeoutMs);

    (socket.once as (ev: keyof ServerToClientEvents, fn: (arg: T) => void) => void)(
      event,
      (payload: T) => {
        clearTimeout(timer);
        resolve(payload);
      }
    );
  });
}

describe('Real-Time Socket.IO, Chat, Notifications & Domain Hooks', () => {
  let app: ReturnType<typeof createApp>;
  let httpServer: http.Server;
  let ioServer: TypedSocketServer;
  let baseUrl: string;
  let state: ReturnType<typeof createRealtimeStub>;
  const openClients: TestClientSocket[] = [];

  let sellerToken: string;
  let sellerRevokedToken: string;
  let buyerToken: string;
  let outsiderToken: string;

  const connectClient = async (token?: string): Promise<TestClientSocket> => {
    const client: TestClientSocket = createClientSocket(baseUrl, {
      transports: ['websocket'],
      autoConnect: true,
      reconnection: false,
      auth: token ? { token } : {},
    });
    openClients.push(client);

    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve());
      client.once('connect_error', (err) => reject(err));
    });

    return client;
  };

  beforeEach(async () => {
    state = createRealtimeStub();
    chatRepository.setDb(state.db);
    notificationsRepository.setDb(state.db);
    ordersRepository.setDb(state.db);
    reviewsRepository.setDb(state.db);
    realPrisma.user.findUnique = state.db.user.findUnique;

    notificationsService.setEmitter(realtimeEmitter);
    chatService.setEmitter(realtimeEmitter);
    chatService.setNotifier(notificationsService);
    ordersService.setNotifier(notificationsService);
    reviewsService.setNotifier(notificationsService);

    const mockStripe: StripePaymentProvider = {
      createCheckoutSession: vi.fn(),
      expireCheckoutSession: vi.fn(),
      verifyAndParseWebhook: vi.fn(
        (rawBody: Buffer): ParsedStripeWebhookEvent =>
          JSON.parse(rawBody.toString('utf8')) as ParsedStripeWebhookEvent
      ),
    };
    ordersService.setStripeProvider(mockStripe);

    sellerToken = signAccessToken(USERS.seller, 2);
    sellerRevokedToken = signAccessToken(USERS.seller, 1); // outdated tokenVersion
    buyerToken = signAccessToken(USERS.buyer, 0);
    outsiderToken = signAccessToken(USERS.outsider, 0);

    app = createApp();
    httpServer = http.createServer(app);
    ioServer = attachSocketServer(httpServer, {
      userLookup: async (userId) => {
        const u = state.users.find((x) => x.id === userId);
        return u ? { id: u.id, tokenVersion: u.tokenVersion } : null;
      },
      resolveConversationPeer: chatService.resolveConversationPeer,
    });

    await new Promise<void>((resolve) => {
      httpServer.listen(0, () => resolve());
    });
    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    for (const client of openClients.splice(0, openClients.length)) {
      client.removeAllListeners();
      client.disconnect();
    }
    await closeSocketServer(ioServer);
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  });

  it('rejects unauthenticated, invalid, and tokenVersion-revoked Socket.IO connections with UNAUTHORIZED', async () => {
    await expect(connectClient(undefined)).rejects.toThrow('UNAUTHORIZED');
    await expect(connectClient('not-a-jwt')).rejects.toThrow('UNAUTHORIZED');
    await expect(connectClient(sellerRevokedToken)).rejects.toThrow('UNAUTHORIZED');

    const validClient = await connectClient(sellerToken);
    expect(validClient.connected).toBe(true);
  });

  it('enforces self-chat (400), idempotent conversation creation (201 -> 200), IDOR (403), and chronological cursor pagination', async () => {
    const selfChat = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ listingId: LISTING_ID });
    expect(selfChat.status).toBe(400);

    const first = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ listingId: LISTING_ID });
    expect(first.status).toBe(201);
    const convId = first.body.data.conversation.id as string;

    const repeat = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ listingId: LISTING_ID });
    expect(repeat.status).toBe(200);
    expect(repeat.body.data.conversation.id).toBe(convId);

    // Outsider IDOR checks
    const outsiderRead = await request(app)
      .get(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderRead.status).toBe(403);

    const outsiderSend = await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ content: 'Intruder message' });
    expect(outsiderSend.status).toBe(403);

    // Send 3 messages and verify cursor pagination (limit=2) returns chronological slices
    await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ content: 'Message 1' });
    await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ content: 'Message 2' });
    await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ content: 'Message 3' });

    const page1 = await request(app)
      .get(`/api/v1/conversations/${convId}/messages?limit=2`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.data.items.map((m: { content: string }) => m.content)).toEqual([
      'Message 2',
      'Message 3',
    ]);
    expect(page1.body.data.nextCursor).toBeTypeOf('string');

    const page2 = await request(app)
      .get(
        `/api/v1/conversations/${convId}/messages?limit=2&before=${page1.body.data.nextCursor as string}`
      )
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(page2.status).toBe(200);
    expect(page2.body.data.items.map((m: { content: string }) => m.content)).toEqual([
      'Message 1',
    ]);
    expect(page2.body.data.nextCursor).toBeNull();
  });

  it('pushes real-time message:new, notification:new, messages:read, and IDOR-checked typing events', async () => {
    const sellerSocket = await connectClient(sellerToken);
    const buyerSocket = await connectClient(buyerToken);
    const outsiderSocket = await connectClient(outsiderToken);

    const convRes = await request(app)
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ listingId: LISTING_ID });
    const convId = convRes.body.data.conversation.id as string;

    // Wait for real-time events on seller and buyer sockets when buyer sends a message
    const sellerMsgPromise = waitForSocketEvent<MessageNewEventPayload>(
      sellerSocket,
      'message:new'
    );
    const buyerEchoPromise = waitForSocketEvent<MessageNewEventPayload>(
      buyerSocket,
      'message:new'
    );
    const sellerNotifPromise = waitForSocketEvent<NotificationNewEventPayload>(
      sellerSocket,
      'notification:new'
    );

    const sendRes = await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ content: 'Hi, is this available?' });
    expect(sendRes.status).toBe(201);

    const [sellerMsg, buyerEcho, sellerNotif] = await Promise.all([
      sellerMsgPromise,
      buyerEchoPromise,
      sellerNotifPromise,
    ]);

    expect(sellerMsg.message.content).toBe('Hi, is this available?');
    expect(buyerEcho.message.id).toBe(sellerMsg.message.id);
    expect(sellerNotif.notification.type).toBe(NotificationType.NEW_MESSAGE);
    expect(sellerNotif.unreadCount).toBe(1);

    // Typing: outsider typing must be ignored; buyer typing relays to seller
    const typingReceived = waitForSocketEvent<TypingEventPayload>(
      sellerSocket,
      'typing:start'
    );
    outsiderSocket.emit('typing:start', { conversationId: convId });
    buyerSocket.emit('typing:start', { conversationId: convId });

    const typingPayload = await typingReceived;
    expect(typingPayload).toEqual({
      conversationId: convId,
      userId: USERS.buyer,
    });

    // Mark conversation read -> emits messages:read to buyer and clears NEW_MESSAGE notification
    const readEventPromise = waitForSocketEvent<MessagesReadEventPayload>(
      buyerSocket,
      'messages:read'
    );

    const readRes = await request(app)
      .patch(`/api/v1/conversations/${convId}/read`)
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.updatedCount).toBe(1);

    const readEvent = await readEventPromise;
    expect(readEvent.conversationId).toBe(convId);
    expect(readEvent.readByUserId).toBe(USERS.seller);

    const unreadCountRes = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(unreadCountRes.status).toBe(200);
    expect(unreadCountRes.body.data.unreadCount).toBe(0);
  });

  it('pushes ORDER_PAID and NEW_REVIEW live notifications and supports Notifications REST CRUD + IDOR', async () => {
    const sellerSocket = await connectClient(sellerToken);

    // 1. Stripe checkout.session.completed -> triggers ORDER_PAID notification to seller
    const orderPaidNotifPromise = waitForSocketEvent<NotificationNewEventPayload>(
      sellerSocket,
      'notification:new'
    );

    const webhookRes = await request(app)
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 'valid_sig')
      .send(
        JSON.stringify({
          type: 'checkout.session.completed',
          sessionId: 'cs_test_realtime_01',
          paymentStatus: 'paid',
          orderId: '33333333-3333-4333-8333-333333333301',
        })
      );
    expect(webhookRes.status).toBe(200);

    const orderPaidNotif = await orderPaidNotifPromise;
    expect(orderPaidNotif.notification.type).toBe(NotificationType.ORDER_PAID);
    expect(orderPaidNotif.unreadCount).toBe(1);

    // 2. Buyer creates a review -> triggers NEW_REVIEW notification to seller
    const reviewNotifPromise = waitForSocketEvent<NotificationNewEventPayload>(
      sellerSocket,
      'notification:new'
    );

    const reviewRes = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        orderId: '33333333-3333-4333-8333-333333333301',
        rating: 5,
        comment: 'Super fast shipping!',
      });
    expect(reviewRes.status).toBe(201);

    const reviewNotif = await reviewNotifPromise;
    expect(reviewNotif.notification.type).toBe(NotificationType.NEW_REVIEW);
    expect(reviewNotif.unreadCount).toBe(2);

    // 3. Notifications REST CRUD & IDOR
    const listRes = await request(app)
      .get('/api/v1/notifications?unreadOnly=true')
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(2);
    expect(listRes.body.data.unreadCount).toBe(2);

    const notifId = listRes.body.data.items[0].id as string;

    // Outsider cannot mark seller's notification as read -> 403
    const idorRead = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(idorRead.status).toBe(403);

    // Seller marks one as read -> unreadCount becomes 1
    const singleRead = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(singleRead.status).toBe(200);
    expect(singleRead.body.data.unreadCount).toBe(1);

    // Seller marks all as read -> unreadCount becomes 0
    const allRead = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(allRead.status).toBe(200);
    expect(allRead.body.data.unreadCount).toBe(0);
  });
});