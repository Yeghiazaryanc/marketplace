import type { ListingStatus } from '../listings/listingTypes';

export interface ChatParticipant {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

export interface ChatListingSummary {
  id: string;
  title: string;
  priceCents: number;
  status: ListingStatus;
  coverImage: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  readAt: string | null;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  listingId: string;
  buyerId: string;
  sellerId: string;
  listing: ChatListingSummary;
  peer: ChatParticipant;
  lastMessage: ChatMessage | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConversationResponse {
  data: {
    conversation: ConversationSummary;
  };
}

export interface ConversationsListResponse {
  data: {
    items: ConversationSummary[];
  };
}

export interface MessagesPageResponse {
  data: {
    items: ChatMessage[];
    nextCursor: string | null;
  };
}

export interface SendMessageResponse {
  data: {
    message: ChatMessage;
  };
}

export interface MarkConversationReadResponse {
  data: {
    updatedCount: number;
    readAt: string;
  };
}