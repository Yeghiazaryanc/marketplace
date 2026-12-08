import { Request, Response } from 'express';
import {
  cloudinaryStorage,
  hasValidImageSignature,
  ImageStorageProvider,
  sanitizeUploadSubfolder,
} from '../../infrastructure/cloudinary/cloudinary.service';
import { AppError } from '../../shared/errors/AppError';
import { asyncHandler } from '../../shared/utils/asyncHandler';

export class UploadsController {
  constructor(private storage: ImageStorageProvider = cloudinaryStorage) {}

  setStorageProvider(provider: ImageStorageProvider): void {
    this.storage = provider;
  }

  uploadImage = asyncHandler(async (req: Request, res: Response) => {
    const file = req.file;
    if (!file) {
      throw AppError.badRequest('Image file is required in the "image" form field');
    }

    if (!hasValidImageSignature(file.buffer, file.mimetype)) {
      throw AppError.badRequest(
        'File content does not match a valid JPEG, PNG, or WebP image'
      );
    }

    const rawFolder =
      typeof req.body?.folder === 'string'
        ? req.body.folder
        : typeof req.query.folder === 'string'
          ? req.query.folder
          : 'general';

    const folder = sanitizeUploadSubfolder(rawFolder);
    const uploaded = await this.storage.uploadImage(file.buffer, folder);

    res.status(201).json({
      data: uploaded,
    });
  });
}

export const uploadsController = new UploadsController();