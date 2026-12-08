import { ImageOff } from 'lucide-react';
import { useState } from 'react';

export interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  containerClassName?: string;
}

export function SafeImage({
  src,
  alt,
  className = 'h-full w-full object-cover',
  containerClassName = 'h-full w-full',
}: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedSrc = src?.trim() ?? '';
  const canRenderImage = trimmedSrc.length > 0 && failedSrc !== trimmedSrc;

  if (!canRenderImage) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[#1c1e22] text-[#8b8882] ${containerClassName}`}
      >
        <ImageOff className="h-7 w-7 opacity-60" aria-hidden="true" />
        <span className="text-xs font-medium tracking-wide">No image</span>
      </div>
    );
  }

  return (
    <img
      src={trimmedSrc}
      alt={alt}
      loading="lazy"
      className={className}
      onError={() => setFailedSrc(trimmedSrc)}
    />
  );
}