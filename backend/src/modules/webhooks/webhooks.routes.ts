import express, { Request, Response, Router } from 'express';
import { AppError } from '../../shared/errors/AppError';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { ordersService } from '../orders/orders.service';

export const webhooksRouter = Router();

webhooksRouter.post(
  '/stripe',
  express.raw({ type: 'application/json' }),
  asyncHandler(async (req: Request, res: Response) => {
    if (!Buffer.isBuffer(req.body)) {
      throw AppError.badRequest(
        'Webhook endpoint requires raw application/json payload'
      );
    }

    const signature = req.header('stripe-signature');
    const result = await ordersService.handleStripeWebhook(req.body, signature);
    res.status(200).json({ data: result });
  })
);