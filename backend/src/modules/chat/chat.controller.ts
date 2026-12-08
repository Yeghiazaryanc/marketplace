import { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import {
  ConversationIdParam,
  CreateConversationInput,
  ListMessagesQuery,
  SendMessageInput,
} from './chat.schema';
import { chatService, ChatService } from './chat.service';

export class ChatController {
  constructor(private readonly service: ChatService = chatService) {}

  createOrGet = asyncHandler(async (req: Request, res: Response) => {
    const { listingId } = req.body as CreateConversationInput;
    const result = await this.service.startOrGetConversation(
      listingId,
      req.user!.id
    );
    res.status(result.statusCode).json({
      data: { conversation: result.conversation },
    });
  });

  listConversations = asyncHandler(async (req: Request, res: Response) => {
    const items = await this.service.listConversations(req.user!.id);
    res.status(200).json({
      data: { items },
    });
  });

  listMessages = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as ConversationIdParam;
    const query = req.validatedQuery as ListMessagesQuery;
    const result = await this.service.listMessages(id, req.user!.id, query);
    res.status(200).json({ data: result });
  });

  sendMessage = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as ConversationIdParam;
    const { content } = req.body as SendMessageInput;
    const message = await this.service.sendMessage(id, req.user!.id, content);
    res.status(201).json({
      data: { message },
    });
  });

  markRead = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as ConversationIdParam;
    const result = await this.service.markConversationRead(id, req.user!.id);
    res.status(200).json({ data: result });
  });
}

export const chatController = new ChatController();