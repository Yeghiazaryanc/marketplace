import multer from 'multer';
import { AppError } from '../../shared/errors/AppError';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export const imageUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(
        AppError.badRequest(
          'Invalid file type. Only JPEG, PNG, and WebP images are allowed.'
        )
      );
      return;
    }
    cb(null, true);
  },
}).single('image');