import { Router } from 'express';
import { requireAuth } from '../../shared/middlewares/auth.middleware';
import { uploadsController } from './uploads.controller';
import { imageUploadMiddleware } from './uploads.middleware';

export const uploadsRouter = Router();

uploadsRouter.post(
  '/image',
  requireAuth,
  imageUploadMiddleware,
  uploadsController.uploadImage
);