import {
  Conversation,
  ListingStatus,
  Message,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../../infrastructure/db/prisma';

export interface ConversationParticipantRecord {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

export interface ConversationHydratedRecord {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  createdAt: Date;
  updatedAt: Date;
  listing: {
    id: string;
    title: string;
    priceCents: number;
    status: ListingStatus;
    images: string[];
  };
  buyer: ConversationParticipantRecord;
  seller: ConversationParticipantRecord;
  messages: Message[];
}

const conversationIncludeSelect = {
  id: true,
  listingId: true,
  buyerId: true,
  sellerId: true,
  createdAt: true,
  updatedAt: true,
  listing: {
    select: {
      id: true,
      title: true,
      priceCents: true,
      status: true,
      images: true,
    },
  },
  buyer: {
    select: {
      id: true,
      username: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
  seller: {
    select: {
      id: true,
      username: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
  messages: {
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 1,
  },
} satisfies Prisma.ConversationSelect;

export class ChatRepository {
  constructor(private db: PrismaClient = defaultPrisma) {}

  setDb(db: PrismaClient): void {
    this.db = db;
  }

  async findListingForChat(
    listingId: string
  ): Promise<{ id: string; sellerId: string; title: string } | null> {
    return this.db.listing.findUnique({
      where: { id: listingId },
      select: { id: true, sellerId: true, title: true },
    });
  }

  async findUserPublicName(
    userId: string
  ): Promise<{ firstName: string; lastName: string; username: string } | null> {
    return this.db.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true, username: true },
    });
  }

  async findOrCreateConversation(params: {
    listingId: string;
    buyerId: string;
    sellerId: string;
  }): Promise<{ conversation: ConversationHydratedRecord; created: boolean }> {
    const existing = await this.db.conversation.findUnique({
      where: {
        listingId_buyerId_sellerId: {
          listingId: params.listingId,
          buyerId: params.buyerId,
          sellerId: params.sellerId,
        },
      },
      select: conversationIncludeSelect,
    });

    if (existing) {
      return { conversation: existing, created: false };
    }

    try {
      const created = await this.db.conversation.create({
        data: {
          listingId: params.listingId,
          buyerId: params.buyerId,
          sellerId: params.sellerId,
        },
        select: conversationIncludeSelect,
      });
      return { conversation: created, created: true };
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const raced = await this.db.conversation.findUnique({
          where: {
            listingId_buyerId_sellerId: {
              listingId: params.listingId,
              buyerId: params.buyerId,
              sellerId: params.sellerId,
            },
          },
          select: conversationIncludeSelect,
        });
        if (raced) {
          return { conversation: raced, created: false };
        }
      }
      throw error;
    }
  }

  async findConversationRawById(id: string): Promise<Conversation | null> {
    return this.db.conversation.findUnique({ where: { id } });
  }

  async findUserConversations(
    userId: string
  ): Promise<ConversationHydratedRecord[]> {
    return this.db.conversation.findMany({
      where: {
        OR: [{ buyerId: userId }, { sellerId: userId }],
      },
      orderBy: { updatedAt: 'desc' },
      select: conversationIncludeSelect,
    });
  }

  /**
   * Single batch GROUP BY query for unread counts across all conversations (zero N+1).
   */
  async countUnreadByConversations(
    userId: string,
    conversationIds: string[]
  ): Promise<Record<string, number>> {
    const unreadCounts: Record<string, number> = {};
    if (conversationIds.length === 0) {
      return unreadCounts;
    }

    const rows = await this.db.message.groupBy({
      by: ['conversationId'],
      where: {
        conversationId: { in: conversationIds },
        senderId: { not: userId },
        readAt: null,
      },
      _count: { _all: true },
    });

    for (const row of rows) {
      unreadCounts[row.conversationId] = row._count._all;
    }

    return unreadCounts;
  }

  async findMessageInConversation(
    conversationId: string,
    messageId: string
  ): Promise<{ id: string } | null> {
    return this.db.message.findFirst({
      where: { id: messageId, conversationId },
      select: { id: true },
    });
  }

  /**
   * Cursor-based pagination: fetches newest-first up to limit + 1, then reverses
   * the page to chronological order (oldest -> newest) for direct UI rendering.
   */
  async findMessagesPaginated(
    conversationId: string,
    options: { before?: string; limit: number }
  ): Promise<{ items: Message[]; nextCursor: string | null }> {
    const rows = await this.db.message.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: options.limit + 1,
      ...(options.before
        ? {
            cursor: { id: options.before },
            skip: 1,
          }
        : {}),
    });

    const hasMore = rows.length > options.limit;
    const pageRows = hasMore ? rows.slice(0, options.limit) : rows;
    const oldestInPage = pageRows[pageRows.length - 1];
    const nextCursor = hasMore && oldestInPage ? oldestInPage.id : null;

    return {
      items: pageRows.reverse(),
      nextCursor,
    };
  }

  async createMessageAndTouchConversation(params: {
    conversationId: string;
    senderId: string;
    content: string;
  }): Promise<Message> {
    const message = await this.db.message.create({
      data: {
        conversationId: params.conversationId,
        senderId: params.senderId,
        content: params.content,
      },
    });

    await this.db.conversation.update({
      where: { id: params.conversationId },
      data: { updatedAt: message.createdAt },
    });

    return message;
  }

  async markIncomingMessagesRead(
    conversationId: string,
    readerUserId: string,
    readAt: Date
  ): Promise<number> {
    const result = await this.db.message.updateMany({
      where: {
        conversationId,
        senderId: { not: readerUserId },
        readAt: null,
      },
      data: { readAt },
    });
    return result.count;
  }
}

export const chatRepository = new ChatRepository();
