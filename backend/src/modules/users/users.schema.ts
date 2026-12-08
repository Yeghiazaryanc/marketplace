import { z } from 'zod';

export const usernameParamSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Invalid username')
    .max(30, 'Invalid username'),
});

export const updateProfileSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name cannot be empty').max(80).optional(),
    lastName: z.string().trim().min(1, 'Last name cannot be empty').max(80).optional(),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(30, 'Username must be at most 30 characters')
      .regex(
        /^[a-zA-Z0-9_]+$/,
        'Username can contain only letters, numbers, and underscores'
      )
      .optional(),
    bio: z.string().trim().max(500, 'Bio must be at most 500 characters').optional(),
    avatarUrl: z
      .string()
      .trim()
      .url('Avatar URL must be a valid URL')
      .max(2048)
      .nullable()
      .optional(),
    // Captured explicitly so Demo Account Guard can return 403 if attempted
    email: z.string().trim().email().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(72, 'New password must be at most 72 characters'),
});

export type UsernameParam = z.infer<typeof usernameParamSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;