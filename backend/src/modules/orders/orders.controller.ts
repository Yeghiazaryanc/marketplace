import { Request, Response } from 'express';
import { AppError } from '../../shared/errors/AppError';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import {
  CreateCheckoutInput,
  idempotencyKeyHeaderSchema,
  MyOrdersQuery,
  OrderIdParam,
  SessionIdParam,
} from './orders.schema';
import { ordersService, OrdersService } from './orders.service';

export class OrdersController {
  constructor(private readonly service: OrdersService = ordersService) {}

  checkout = asyncHandler(async (req: Request, res: Response) => {
    const rawKey = req.header('Idempotency-Key');
    const parsedKey = idempotencyKeyHeaderSchema.safeParse(rawKey);
    if (!parsedKey.success) {
      throw AppError.badRequest(
        'A valid Idempotency-Key header is required',
        parsedKey.error.flatten().formErrors
      );
    }

    const { listingId } = req.body as CreateCheckoutInput;
    const result = await this.service.createCheckout({
      listingId,
      buyerId: req.user!.id,
      idempotencyKey: parsedKey.data,
    });

    res.status(result.statusCode).json({
      data: result.data,
    });
  });

  listMine = asyncHandler(async (req: Request, res: Response) => {
    const query = req.validatedQuery as MyOrdersQuery;
    const result = await this.service.listMyOrders(
      req.user!.id,
      query.role,
      query.page,
      query.limit
    );
    res.status(200).json({ data: result });
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as OrderIdParam;
    const order = await this.service.getOrderById(id, req.user!.id);
    res.status(200).json({ data: { order } });
  });

  getBySessionId = asyncHandler(async (req: Request, res: Response) => {
    const { stripeSessionId } = req.validatedParams as SessionIdParam;
    const order = await this.service.getOrderBySessionId(
      stripeSessionId,
      req.user!.id
    );
    res.status(200).json({ data: { order } });
  });

  cancel = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as OrderIdParam;
    const result = await this.service.cancelOrder(id, req.user!.id);
    res.status(200).json({ data: result });
  });
}

export const ordersController = new OrdersController();