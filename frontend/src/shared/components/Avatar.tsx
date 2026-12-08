import { useState } from 'react';

export interface AvatarProps {
  src?: string | null;
  firstName?: string;
  lastName?: string;
  username?: string;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl',
};

export function getInitials(
  firstName?: string,
  lastName?: string,
  username?: string
): string {
  const first = firstName?.trim().charAt(0) ?? '';
  const last = lastName?.trim().charAt(0) ?? '';
  const combined = `${first}${last}`.toUpperCase();
  if (combined.length > 0) {
    return combined;
  }

  const fromUsername = username?.trim().slice(0, 2).toUpperCase() ?? '';
  return fromUsername.length > 0 ? fromUsername : 'U';
}

export function Avatar({
  src,
  firstName,
  lastName,
  username,
  alt,
  size = 'sm',
  className = '',
}: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedSrc = src?.trim() ?? '';
  const canRenderImage = trimmedSrc.length > 0 && failedSrc !== trimmedSrc;
  const initials = getInitials(firstName, lastName, username);
  const label =
    alt ??
    ([firstName, lastName].filter(Boolean).join(' ').trim() ||
      username ||
      'User avatar');

  return (
    <span
      role="img"
      aria-label={label}
      className={`relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full border border-[#363941] bg-[#24201a] font-semibold tracking-wide text-[#d6b685] ${SIZE_CLASSES[size]} ${className}`}
    >
      {canRenderImage ? (
        <img
          src={trimmedSrc}
          alt={label}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(trimmedSrc)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}