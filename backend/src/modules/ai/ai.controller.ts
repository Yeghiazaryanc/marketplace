import { Request, Response } from 'express';
import { logger } from '../../config/logger';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import {
  ConciergeRequestInput,
  ListingDraftRequestInput,
} from './ai.schema';
import { aiService, AiService, AiUnavailableError } from './ai.service';

function writeSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export class AiController {
  constructor(private readonly service: AiService = aiService) {}

  concierge = async (req: Request, res: Response): Promise<void> => {
    const body = req.body as ConciergeRequestInput;
    const abortController = new AbortController();

    const handleDisconnect = () => {
      if (!res.writableEnded && !abortController.signal.aborted) {
        abortController.abort();
      }
    };

    req.on('aborted', handleDisconnect);
    res.on('close', handleDisconnect);

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    try {
      await this.service.runConciergeStream({
        query: body.query,
        history: body.history,
        viewerUserId: req.user?.id,
        signal: abortController.signal,
        callbacks: {
          onListings: (payload) => writeSseEvent(res, 'listings', payload),
          onToken: (payload) => writeSseEvent(res, 'token', payload),
          onDone: (payload) => writeSseEvent(res, 'done', payload),
        },
      });
    } catch (error: unknown) {
      if (!abortController.signal.aborted) {
        logger.error({ err: error }, 'Unhandled error during AI concierge SSE stream');
        writeSseEvent(res, 'error', {
          code: 'AI_STREAM_ERROR',
          message: 'An unexpected error occurred while generating recommendations.',
        });
      }
    } finally {
      req.off('aborted', handleDisconnect);
      res.off('close', handleDisconnect);
      if (!res.writableEnded) {
        res.end();
      }
    }
  };

  listingDraft = asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as ListingDraftRequestInput;
    const abortController = new AbortController();

    const handleDisconnect = () => {
      if (!res.writableEnded && !abortController.signal.aborted) {
        abortController.abort();
      }
    };

    req.on('aborted', handleDisconnect);
    res.on('close', handleDisconnect);

    try {
      const draft = await this.service.generateListingDraft({
        imageUrl: body.imageUrl,
        notes: body.notes,
        signal: abortController.signal,
      });

      res.status(200).json({ data: { draft } });
    } catch (error: unknown) {
      if (error instanceof AiUnavailableError) {
        res.status(error.statusCode).json({
          error: {
            code: error.code,
            message: error.message,
          },
        });
        return;
      }
      throw error;
    } finally {
      req.off('aborted', handleDisconnect);
      res.off('close', handleDisconnect);
    }
  });
}

export const aiController = new AiController();