import { ListingStatus, Message, NotificationType } from '@prisma/client';
import { realtimeEmitter } from '../../infrastructure/socket/socket.server';
import {
  RealtimeEmitter,
  RealtimeMessageDto,
} from '../../infrastructure/socket/socket.types';
import { AppError } from '../../shared/errors/AppError';
import { DomainNotifier } from '../../shared/types/notifier';
import {
  notificationsService,
  NotificationsService,
} from '../notifications/notifications.service';
import {
  chatRepository,
  ChatRepository,
  ConversationHydratedRecord,
  ConversationParticipantRecord,
} from './chat.repository';

export interface MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  readAt: string | null;
  createdAt: string;
}

export interface ConversationSummaryDto {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  listing: {
    id: string;
    title: string;
    priceCents: number;
    status: ListingStatus;
    coverImage: string | null;
  };
  peer: ConversationParticipantRecord;
  lastMessage: MessageDto | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

function toMessageDto(msg: Message): MessageDto {
  return {
    id: msg.id,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    content: msg.content,
    readAt: msg.readAt ? msg.readAt.toISOString() : null,
    createdAt: msg.createdAt.toISOString(),
  };
}

function toConversationSummaryDto(
  record: ConversationHydratedRecord,
  currentUserId: string,
  unreadCount: number
): ConversationSummaryDto {
  const peer =
    record.buyerId === currentUserId ? record.seller : record.buyer;
  const lastMsg = record.messages[0] ?? null;

  return {
    id: record.id,
    listingId: record.listingId,
    buyerId: record.buyerId,
    sellerId: record.sellerId,
    listing: {
      id: record.listing.id,
      title: record.listing.title,
      priceCents: record.listing.priceCents,
      status: record.listing.status,
      coverImage: record.listing.images[0] ?? null,
    },
    peer,
    lastMessage: lastMsg ? toMessageDto(lastMsg) : null,
    unreadCount,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class ChatService {
  constructor(
    private readonly repository: ChatRepository = chatRepository,
    private emitter: RealtimeEmitter = realtimeEmitter,
    private notifier: DomainNotifier = notificationsService,
    private readonly notificationsModule: NotificationsService = notificationsService
  ) {}

  setEmitter(emitter: RealtimeEmitter): void {
    this.emitter = emitter;
  }

  setNotifier(notifier: DomainNotifier): void {
    this.notifier = notifier;
  }

  /**
   * Used by Socket.IO typing handler to verify membership (IDOR check)
   * and return the peer's userId, or null if actor is not a participant.
   */
  resolveConversationPeer = async (
    conversationId: string,
    actorUserId: string
  ): Promise<string | null> => {
    const conv = await this.repository.findConversationRawById(conversationId);
    if (!conv) return null;

    if (conv.buyerId === actorUserId) return conv.sellerId;
    if (conv.sellerId === actorUserId) return conv.buyerId;
    return null;
  };

  async startOrGetConversation(
    listingId: string,
    currentUserId: string
  ): Promise<{ statusCode: 200 | 201; conversation: ConversationSummaryDto }> {
    const listing = await this.repository.findListingForChat(listingId);
    if (!listing) {
      throw AppError.notFound('Listing not found');
    }

    if (listing.sellerId === currentUserId) {
      throw AppError.badRequest('You cannot start a conversation with yourself');
    }

    const { conversation, created } =
      await this.repository.findOrCreateConversation({
        listingId: listing.id,
        buyerId: currentUserId,
        sellerId: listing.sellerId,
      });

    const unreadMap = await this.repository.countUnreadByConversations(
      currentUserId,
      [conversation.id]
    );

    return {
      statusCode: created ? 201 : 200,
      conversation: toConversationSummaryDto(
        conversation,
        currentUserId,
        unreadMap[conversation.id] ?? 0
      ),
    };
  }

  async listConversations(
    currentUserId: string
  ): Promise<ConversationSummaryDto[]> {
    const records = await this.repository.findUserConversations(currentUserId);
    const ids = records.map((c) => c.id);
    const unreadMap = await this.repository.countUnreadByConversations(
      currentUserId,
      ids
    );

    const mapped = records.map((record) =>
      toConversationSummaryDto(
        record,
        currentUserId,
        unreadMap[record.id] ?? 0
      )
    );

    // Ensure latest message timestamp (or conversation update/creation) orders descending
    mapped.sort((a, b) => {
      const aTime = Date.parse(a.lastMessage?.createdAt ?? a.updatedAt);
      const bTime = Date.parse(b.lastMessage?.createdAt ?? b.updatedAt);
      return bTime - aTime;
    });

    return mapped;
  }

  async listMessages(
    conversationId: string,
    actorUserId: string,
    options: { before?: string; limit: number }
  ): Promise<{ items: MessageDto[]; nextCursor: string | null }> {
    const conv = await this.repository.findConversationRawById(conversationId);
    if (!conv) {
      throw AppError.notFound('Conversation not found');
    }

    if (conv.buyerId !== actorUserId && conv.sellerId !== actorUserId) {
      throw AppError.forbidden(
        'You do not have access to this conversation'
      );
    }

    if (options.before) {
      const cursorMsg = await this.repository.findMessageInConversation(
        conversationId,
        options.before
      );
      if (!cursorMsg) {
        throw AppError.badRequest('Invalid pagination cursor for conversation');
      }
    }

    const { items, nextCursor } = await this.repository.findMessagesPaginated(
      conversationId,
      options
    );

    return {
      items: items.map(toMessageDto),
      nextCursor,
    };
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    content: string
  ): Promise<MessageDto> {
    const conv = await this.repository.findConversationRawById(conversationId);
    if (!conv) {
      throw AppError.notFound('Conversation not found');
    }

    if (conv.buyerId !== senderId && conv.sellerId !== senderId) {
      throw AppError.forbidden(
        'You do not have permission to send messages in this conversation'
      );
    }

    const recipientId =
      conv.buyerId === senderId ? conv.sellerId : conv.buyerId;

    const created = await this.repository.createMessageAndTouchConversation({
      conversationId,
      senderId,
      content,
    });

    const dto: RealtimeMessageDto = toMessageDto(created);

    // Multi-tab real-time sync: emit to both recipient and sender personal rooms
    this.emitter.emitToUser(recipientId, 'message:new', {
      conversationId,
      message: dto,
    });
    this.emitter.emitToUser(senderId, 'message:new', {
      conversationId,
      message: dto,
    });

    // Persist + push live NEW_MESSAGE notification to recipient (best-effort)
    const sender = await this.repository.findUserPublicName(senderId);
    const senderLabel = sender
      ? `${sender.firstName} ${sender.lastName}`.trim() || `@${sender.username}`
      : 'Someone';
    const preview =
      content.length > 120 ? `${content.slice(0, 117)}...` : content;

    await this.notifier.notifyBestEffort({
      userId: recipientId,
      type: NotificationType.NEW_MESSAGE,
      title: `New message from ${senderLabel}`,
      body: preview,
      metadata: {
        conversationId,
        listingId: conv.listingId,
        senderId,
      },
    });

    return dto;
  }

  async markConversationRead(
    conversationId: string,
    actorUserId: string
  ): Promise<{ updatedCount: number; readAt: string }> {
    const conv = await this.repository.findConversationRawById(conversationId);
    if (!conv) {
      throw AppError.notFound('Conversation not found');
    }

    if (conv.buyerId !== actorUserId && conv.sellerId !== actorUserId) {
      throw AppError.forbidden(
        'You do not have access to this conversation'
      );
    }

    const peerId =
      conv.buyerId === actorUserId ? conv.sellerId : conv.buyerId;
    const readAt = new Date();

    const updatedCount = await this.repository.markIncomingMessagesRead(
      conversationId,
      actorUserId,
      readAt
    );

    // Also clear unread NEW_MESSAGE notifications tied to this conversation
    try {
      await this.notificationsModule.markConversationMessageNotificationsRead(
        actorUserId,
        conversationId
      );
    } catch {
      // Best-effort notification sync
    }

    const payload = {
      conversationId,
      readByUserId: actorUserId,
      readAt: readAt.toISOString(),
    };

    this.emitter.emitToUser(peerId, 'messages:read', payload);
    this.emitter.emitToUser(actorUserId, 'messages:read', payload);

    return {
      updatedCount,
      readAt: payload.readAt,
    };
  }
}

export const chatService = new ChatService();