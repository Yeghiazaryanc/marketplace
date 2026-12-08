import { Readable } from 'node:stream';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { env } from '../../config/env';
import { AppError } from '../../shared/errors/AppError';

export interface UploadedImageResult {
  url: string;
  publicId: string;
}

export interface ImageStorageProvider {
  uploadImage(buffer: Buffer, subfolder: string): Promise<UploadedImageResult>;
  deleteImage(publicId: string): Promise<void>;
}

const ALLOWED_SUBFOLDERS = new Set(['listings', 'avatars', 'general']);

export function sanitizeUploadSubfolder(raw?: string): string {
  if (!raw) return 'general';
  const normalized = raw.trim().toLowerCase();
  return ALLOWED_SUBFOLDERS.has(normalized) ? normalized : 'general';
}

export function hasValidImageSignature(buffer: Buffer, mimetype: string): boolean {
  if (mimetype === 'image/jpeg') {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (mimetype === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mimetype === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

export class CloudinaryStorageProvider implements ImageStorageProvider {
  private configured = false;

  private ensureConfigured(): void {
    if (this.configured) return;

    if (
      !env.CLOUDINARY_CLOUD_NAME ||
      !env.CLOUDINARY_API_KEY ||
      !env.CLOUDINARY_API_SECRET
    ) {
      throw AppError.serviceUnavailable(
        'Image upload service (Cloudinary) is not configured on this server'
      );
    }

    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });

    this.configured = true;
  }

  async uploadImage(buffer: Buffer, subfolder: string): Promise<UploadedImageResult> {
    this.ensureConfigured();
    const safeSubfolder = sanitizeUploadSubfolder(subfolder);
    const folder = `${env.CLOUDINARY_UPLOAD_FOLDER}/${safeSubfolder}`;

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        },
        (error, uploadResult) => {
          if (error || !uploadResult) {
            reject(
              AppError.serviceUnavailable(
                error?.message ?? 'Failed to upload image to Cloudinary'
              )
            );
            return;
          }
          resolve(uploadResult);
        }
      );

      Readable.from(buffer).pipe(uploadStream);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
    };
  }

  async deleteImage(publicId: string): Promise<void> {
    this.ensureConfigured();
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  }
}

export const cloudinaryStorage: ImageStorageProvider = new CloudinaryStorageProvider();