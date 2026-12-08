import { Camera, Loader2, Trash2 } from 'lucide-react';
import {
  type ChangeEvent,
  type FormEvent,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAppDispatch } from '../../app/hooks';
import { Avatar } from '../../shared/components/Avatar';
import { pushToast } from '../../shared/toast/toastSlice';
import { parseApiError } from '../../shared/utils/apiError';
import type { AuthUser } from '../auth/authTypes';
import { validateImageFile } from '../listings/listingUtils';
import {
  useUpdateMyProfileMutation,
  useUploadAvatarMutation,
} from './accountApi';
import {
  isProfileFormDirty,
  profileSettingsSchema,
  type ProfileFormValues,
} from './accountUtils';

interface ProfileSettingsTabProps {
  user: AuthUser;
}

type ProfileField = 'firstName' | 'lastName' | 'username' | 'bio' | 'avatarUrl';

export function ProfileSettingsTab({ user }: ProfileSettingsTabProps) {
  const dispatch = useAppDispatch();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [updateMyProfile, { isLoading: isSaving }] =
    useUpdateMyProfileMutation();
  const [uploadAvatar, { isLoading: isUploadingAvatar }] =
    useUploadAvatarMutation();

  const initialValues = useMemo<ProfileFormValues>(
    () => ({
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      bio: user.bio ?? '',
      avatarUrl: user.avatarUrl ?? null,
    }),
    [user.firstName, user.lastName, user.username, user.bio, user.avatarUrl]
  );

  const [firstName, setFirstName] = useState(initialValues.firstName);
  const [lastName, setLastName] = useState(initialValues.lastName);
  const [username, setUsername] = useState(initialValues.username);
  const [bio, setBio] = useState(initialValues.bio);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialValues.avatarUrl
  );

  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ProfileField, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const currentValues: ProfileFormValues = {
    firstName,
    lastName,
    username,
    bio,
    avatarUrl,
  };

  const isDirty = isProfileFormDirty(initialValues, currentValues);

  const handleAvatarFileChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    setAvatarError(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setAvatarError(validation.error ?? 'Invalid image file.');
      return;
    }

    try {
      const res = await uploadAvatar(file).unwrap();
      setAvatarUrl(res.data.url);
      dispatch(
        pushToast({
          variant: 'info',
          title: 'Photo uploaded',
          description: 'Click “Save changes” to update your profile avatar.',
        })
      );
    } catch (err: unknown) {
      const parsed = parseApiError(err, 'Failed to upload avatar image.');
      setAvatarError(parsed.message);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isDirty || isSaving || isUploadingAvatar) return;

    setFormError(null);
    setFieldErrors({});

    const parsed = profileSettingsSchema.safeParse(currentValues);
    if (!parsed.success) {
      const nextErrors: Partial<Record<ProfileField, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '') as ProfileField;
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    try {
      const res = await updateMyProfile({
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        username: parsed.data.username,
        bio: parsed.data.bio,
        avatarUrl: parsed.data.avatarUrl,
      }).unwrap();

      setFirstName(res.data.user.firstName);
      setLastName(res.data.user.lastName);
      setUsername(res.data.user.username);
      setBio(res.data.user.bio ?? '');
      setAvatarUrl(res.data.user.avatarUrl ?? null);

      dispatch(
        pushToast({
          variant: 'success',
          title: 'Profile updated',
          description: 'Your changes have been saved.',
        })
      );
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Could not save profile changes.');

      if (
        apiErr.status === 409 &&
        apiErr.conflictFields.includes('username')
      ) {
        setFieldErrors({ username: 'This username is already taken' });
        return;
      }

      if (Object.keys(apiErr.fieldErrors).length > 0) {
        const nextErrors: Partial<Record<ProfileField, string>> = {};
        for (const [k, v] of Object.entries(apiErr.fieldErrors)) {
          if (
            k === 'firstName' ||
            k === 'lastName' ||
            k === 'username' ||
            k === 'bio' ||
            k === 'avatarUrl'
          ) {
            nextErrors[k] = v;
          }
        }
        setFieldErrors(nextErrors);
        return;
      }

      setFormError(apiErr.message);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="space-y-6"
    >
      {/* Avatar Upload Row */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#22242a] bg-[#181a1f] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Avatar
              src={avatarUrl}
              firstName={firstName}
              lastName={lastName}
              username={username}
              size="lg"
            />
            {isUploadingAvatar && (
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
                <Loader2 className="h-5 w-5 animate-spin text-[#d6b685]" />
              </span>
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-[#f5f3ef]">
              Profile photo
            </p>
            <p className="mt-0.5 text-xs text-[#b6b3ac]">
              JPEG, PNG, or WebP up to 5MB.
            </p>
            {avatarError && (
              <p role="alert" className="mt-1 text-xs text-rose-400">
                {avatarError}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleAvatarFileChange(e)}
            className="hidden"
            aria-label="Upload profile photo"
          />
          <button
            type="button"
            disabled={isUploadingAvatar || isSaving}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#363941] bg-[#1c1e22] px-3.5 text-xs font-medium text-[#f5f3ef] transition hover:border-[#d6b685]/60 disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5 text-[#d6b685]" />
            <span>{isUploadingAvatar ? 'Uploading...' : 'Change photo'}</span>
          </button>

          {avatarUrl && (
            <button
              type="button"
              disabled={isUploadingAvatar || isSaving}
              onClick={() => {
                setAvatarError(null);
                setAvatarUrl(null);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          {formError}
        </div>
      )}

      {/* Name Fields */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="settings-first-name"
            className="block text-xs font-medium text-[#d2cfc8]"
          >
            First name
          </label>
          <input
            id="settings-first-name"
            type="text"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            disabled={isSaving}
            className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
          />
          {fieldErrors.firstName && (
            <p className="mt-1 text-xs text-rose-400">
              {fieldErrors.firstName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="settings-last-name"
            className="block text-xs font-medium text-[#d2cfc8]"
          >
            Last name
          </label>
          <input
            id="settings-last-name"
            type="text"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            disabled={isSaving}
            className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
          />
          {fieldErrors.lastName && (
            <p className="mt-1 text-xs text-rose-400">
              {fieldErrors.lastName}
            </p>
          )}
        </div>
      </div>

      {/* Email (Read-only) */}
      <div>
        <label
          htmlFor="settings-email"
          className="block text-xs font-medium text-[#d2cfc8]"
        >
          Email
        </label>
        <input
          id="settings-email"
          type="email"
          value={user.email}
          readOnly
          disabled
          className="mt-1.5 h-11 w-full cursor-not-allowed rounded-xl border border-[#26282e] bg-[#141519] px-3.5 text-sm text-[#9c9992]"
        />
        <p className="mt-1 text-xs text-[#8b8882]">
          Email address is locked for account security.
        </p>
      </div>

      {/* Username */}
      <div>
        <label
          htmlFor="settings-username"
          className="block text-xs font-medium text-[#d2cfc8]"
        >
          Username
        </label>
        <input
          id="settings-username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={isSaving}
          className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
        />
        {fieldErrors.username && (
          <p className="mt-1 text-xs text-rose-400">{fieldErrors.username}</p>
        )}
      </div>

      {/* Bio */}
      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor="settings-bio"
            className="block text-xs font-medium text-[#d2cfc8]"
          >
            Bio
          </label>
          <span className="text-xs text-[#8b8882]">{bio.length}/500</span>
        </div>
        <textarea
          id="settings-bio"
          rows={4}
          maxLength={500}
          placeholder="Tell buyers and sellers a bit about yourself..."
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          disabled={isSaving}
          className="mt-1.5 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] p-3.5 text-sm leading-relaxed text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:opacity-60"
        />
        {fieldErrors.bio && (
          <p className="mt-1 text-xs text-rose-400">{fieldErrors.bio}</p>
        )}
      </div>

      {/* Dirty-State Save Button */}
      <div className="flex items-center justify-end gap-3 border-t border-[#22242a] pt-5">
        <button
          type="submit"
          disabled={!isDirty || isSaving || isUploadingAvatar}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-6 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:cursor-not-allowed disabled:bg-[#26282e] disabled:text-[#8b8882]"
        >
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isSaving ? 'Saving...' : 'Save changes'}</span>
        </button>
      </div>
    </form>
  );
}