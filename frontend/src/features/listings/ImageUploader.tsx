import { ImagePlus, Loader2, Star, Trash2, UploadCloud } from 'lucide-react';
import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import { SafeImage } from '../../shared/components/SafeImage';
import { parseApiError } from '../../shared/utils/apiError';
import { useUploadListingImageMutation } from './listingsApi';
import { MAX_LISTING_IMAGES, validateImageFile } from './listingUtils';

interface ImageUploaderProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  disabled?: boolean;
  error?: string;
}

interface PendingUpload {
  id: string;
  previewUrl: string;
  fileName: string;
}

export function ImageUploader({
  images,
  onChange,
  disabled = false,
  error,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadListingImage] = useUploadListingImageMutation();
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const remainingSlots = Math.max(
    0,
    MAX_LISTING_IMAGES - images.length - pendingUploads.length
  );

  const processFiles = async (fileList: FileList | File[]) => {
    setUploadError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    if (remainingSlots <= 0) {
      setUploadError(`You can upload up to ${MAX_LISTING_IMAGES} images.`);
      return;
    }

    const errors: string[] = [];
    const acceptedFiles: File[] = [];

    for (const file of files) {
      if (acceptedFiles.length >= remainingSlots) {
        errors.push(`Only ${MAX_LISTING_IMAGES} images are allowed per listing.`);
        break;
      }
      const check = validateImageFile(file);
      if (!check.valid) {
        errors.push(check.error ?? 'Invalid image file.');
        continue;
      }
      acceptedFiles.push(file);
    }

    if (errors.length > 0) {
      setUploadError(errors[0] ?? 'Some files could not be uploaded.');
    }

    if (acceptedFiles.length === 0) return;

    let latestImages = [...images];

    for (const file of acceptedFiles) {
      const pendingId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const previewUrl = URL.createObjectURL(file);

      setPendingUploads((prev) => [
        ...prev,
        { id: pendingId, previewUrl, fileName: file.name },
      ]);

      try {
        const res = await uploadListingImage(file).unwrap();
        latestImages = [...latestImages, res.data.url];
        onChange(latestImages);
      } catch (err: unknown) {
        const parsed = parseApiError(
          err,
          `Failed to upload ${file.name}. Please try again.`
        );
        setUploadError(parsed.message);
      } finally {
        URL.revokeObjectURL(previewUrl);
        setPendingUploads((prev) => prev.filter((item) => item.id !== pendingId));
      }
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      void processFiles(event.target.files);
    }
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!disabled && remainingSlots > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled || remainingSlots <= 0) return;
    if (event.dataTransfer.files?.length) {
      void processFiles(event.dataTransfer.files);
    }
  };

  const handleRemove = (index: number) => {
    setUploadError(null);
    onChange(images.filter((_, idx) => idx !== index));
  };

  const handleSetAsCover = (index: number) => {
    if (index <= 0 || index >= images.length) return;
    const chosen = images[index];
    if (!chosen) return;
    const rest = images.filter((_, idx) => idx !== index);
    onChange([chosen, ...rest]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-[#d2cfc8]">
          Photos ({images.length}/{MAX_LISTING_IMAGES})
        </label>
        <span className="text-xs text-[#9c9992]">
          JPEG, PNG or WebP · Max 5MB each
        </span>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => {
          if (!disabled && remainingSlots > 0) {
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={disabled || remainingSlots <= 0 ? -1 : 0}
        onKeyDown={(e) => {
          if (
            (e.key === 'Enter' || e.key === ' ') &&
            !disabled &&
            remainingSlots > 0
          ) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        aria-disabled={disabled || remainingSlots <= 0}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
          disabled || remainingSlots <= 0
            ? 'cursor-not-allowed border-[#26282e] bg-[#141519] opacity-60'
            : isDragging
              ? 'cursor-pointer border-[#d6b685] bg-[#24201a]'
              : 'cursor-pointer border-[#2f323a] bg-[#181a1f] hover:border-[#d6b685]/60 hover:bg-[#1c1e24]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled || remainingSlots <= 0}
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload listing images"
        />

        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#24201a] text-[#d6b685]">
          {remainingSlots > 0 ? (
            <UploadCloud className="h-5 w-5" />
          ) : (
            <ImagePlus className="h-5 w-5" />
          )}
        </span>

        <p className="mt-3 text-sm font-medium text-[#f5f3ef]">
          {remainingSlots > 0
            ? 'Drop photos here or click to browse'
            : 'Maximum 5 photos reached'}
        </p>
        <p className="mt-1 text-xs text-[#b6b3ac]">
          {remainingSlots > 0
            ? `First photo is used as the cover image (${remainingSlots} slot${remainingSlots === 1 ? '' : 's'} remaining)`
            : 'Remove a photo if you want to upload another one'}
        </p>
      </div>

      {/* Inline Upload or Validation Errors */}
      {(uploadError || error) && (
        <p role="alert" className="text-xs font-medium text-rose-400">
          {uploadError ?? error}
        </p>
      )}

      {/* Uploaded Previews + Pending Uploads */}
      {(images.length > 0 || pendingUploads.length > 0) && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {images.map((url, index) => (
            <div
              key={`${url}-${index}`}
              className="group relative aspect-square overflow-hidden rounded-xl border border-[#2c2f36] bg-[#1b1d22]"
            >
              <SafeImage
                src={url}
                alt={`Listing photo ${index + 1}`}
                className="h-full w-full object-cover"
              />

              {index === 0 && (
                <span className="absolute top-2 left-2 rounded-md bg-[#d6b685] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#141414] uppercase shadow">
                  Cover
                </span>
              )}

              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-2">
                {index > 0 ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSetAsCover(index)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#151619]/90 px-2 py-1 text-[11px] font-medium text-[#f5f3ef] transition hover:bg-[#d6b685] hover:text-[#141414] disabled:opacity-50"
                  >
                    <Star className="h-3 w-3" />
                    <span>Cover</span>
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleRemove(index)}
                  aria-label={`Remove photo ${index + 1}`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#151619]/90 text-rose-400 transition hover:bg-rose-500 hover:text-white disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {pendingUploads.map((pending) => (
            <div
              key={pending.id}
              className="relative aspect-square overflow-hidden rounded-xl border border-[#d6b685]/40 bg-[#1b1d22]"
            >
              <img
                src={pending.previewUrl}
                alt={pending.fileName}
                className="h-full w-full object-cover opacity-40"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/40 p-2 text-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#d6b685]" />
                <span className="max-w-full truncate text-[11px] font-medium text-[#f5f3ef]">
                  Uploading...
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}