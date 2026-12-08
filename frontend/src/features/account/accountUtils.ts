import { z } from 'zod';
import type { ListingItem, ListingStatus } from '../listings/listingTypes';

export interface ProfileFormValues {
  firstName: string;
  lastName: string;
  username: string;
  bio: string;
  avatarUrl: string | null;
}

export const profileSettingsSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be at most 30 characters')
    .regex(
      /^[a-zA-Z0-9_]+$/,
      'Username can contain only letters, numbers, and underscores'
    ),
  bio: z.string().trim().max(500, 'Bio must be at most 500 characters'),
  avatarUrl: z.string().url('Invalid avatar URL').nullable(),
});

export const passwordChangeFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(72, 'New password must be at most 72 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export function isProfileFormDirty(
  initial: ProfileFormValues,
  current: ProfileFormValues
): boolean {
  return (
    initial.firstName.trim() !== current.firstName.trim() ||
    initial.lastName.trim() !== current.lastName.trim() ||
    initial.username.trim().toLowerCase() !==
      current.username.trim().toLowerCase() ||
    initial.bio.trim() !== current.bio.trim() ||
    (initial.avatarUrl ?? null) !== (current.avatarUrl ?? null)
  );
}

export type MyListingStatusFilter = 'ALL' | ListingStatus;

export interface ListingStatusCounts {
  ALL: number;
  AVAILABLE: number;
  RESERVED: number;
  SOLD: number;
}

export function computeListingStatusCounts(
  items: readonly Pick<ListingItem, 'status'>[]
): ListingStatusCounts {
  const counts: ListingStatusCounts = {
    ALL: items.length,
    AVAILABLE: 0,
    RESERVED: 0,
    SOLD: 0,
  };

  for (const item of items) {
    counts[item.status] += 1;
  }

  return counts;
}

export function filterMyListingsByStatus<T extends Pick<ListingItem, 'status'>>(
  items: readonly T[],
  filter: MyListingStatusFilter
): T[] {
  if (filter === 'ALL') return [...items];
  return items.filter((item) => item.status === filter);
}

export function isListingMutationLocked(status: ListingStatus): boolean {
  return status === 'RESERVED' || status === 'SOLD';
}

export function getListingLockTooltip(status: ListingStatus): string | undefined {
  if (status === 'RESERVED') {
    return 'Reserved listings cannot be edited or deleted.';
  }
  if (status === 'SOLD') {
    return 'Sold listings cannot be edited or deleted.';
  }
  return undefined;
}

export function formatMemberSince(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(ts));
}