import {
  AlertTriangle,
  Info,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../../app/hooks';
import { pushToast } from '../../shared/toast/toastSlice';
import { parseApiError } from '../../shared/utils/apiError';
import { useLogoutAllMutation } from '../auth/authApi';
import { useChangeMyPasswordMutation } from './accountApi';
import { passwordChangeFormSchema } from './accountUtils';

interface SecuritySettingsTabProps {
  isDemo: boolean;
}

type PasswordField = 'currentPassword' | 'newPassword' | 'confirmPassword';

export function SecuritySettingsTab({ isDemo }: SecuritySettingsTabProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const [changeMyPassword, { isLoading: isChangingPassword }] =
    useChangeMyPasswordMutation();
  const [logoutAll, { isLoading: isLoggingOutAll }] = useLogoutAllMutation();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<PasswordField, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLogoutAllModalOpen, setIsLogoutAllModalOpen] = useState(false);

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemo || isChangingPassword) return;

    setFormError(null);
    setFieldErrors({});

    const parsed = passwordChangeFormSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: Partial<Record<PasswordField, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '') as PasswordField;
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    try {
      await changeMyPassword({
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
      }).unwrap();

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      dispatch(
        pushToast({
          variant: 'success',
          title: 'Password updated',
          description:
            'Your password was changed and other sessions have been signed out.',
        })
      );
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Could not change password.');
      if (apiErr.status === 401) {
        setFieldErrors({ currentPassword: 'Current password is incorrect' });
        return;
      }
      setFormError(apiErr.message);
    }
  };

  const handleConfirmLogoutAll = async () => {
    try {
      await logoutAll().unwrap();
      setIsLogoutAllModalOpen(false);
      dispatch(
        pushToast({
          variant: 'info',
          title: 'Signed out of all devices',
          description: 'All active sessions have been revoked.',
        })
      );
      navigate('/login', { replace: true });
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Could not revoke sessions.');
      setIsLogoutAllModalOpen(false);
      dispatch(
        pushToast({
          variant: 'error',
          title: 'Action failed',
          description: apiErr.message,
        })
      );
    }
  };

  return (
    <div className="space-y-8">
      {/* Change Password Card */}
      <section className="rounded-2xl border border-[#22242a] bg-[#181a1f] p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <Lock className="h-4 w-4 text-[#d6b685]" />
          <h2 className="text-base font-semibold text-[#f5f3ef]">
            Change password
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#b6b3ac]">
          Updating your password signs out all other devices while keeping this
          session active.
        </p>

        {isDemo && (
          <div
            role="status"
            className="mt-4 flex items-start gap-3 rounded-xl border border-[#d6b685]/40 bg-[#24201a] px-4 py-3 text-sm text-[#e5e2dc]"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#d6b685]" />
            <div>
              <p className="font-semibold text-[#d6b685]">
                Demo account password cannot be changed
              </p>
              <p className="mt-0.5 text-xs text-[#c7c4bc]">
                Demo credentials are protected so anyone reviewing this
                portfolio can sign in reliably. Create a standard account to
                test password updates.
              </p>
            </div>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
          >
            {formError}
          </div>
        )}

        <form
          onSubmit={(e) => void handlePasswordSubmit(e)}
          noValidate
          className="mt-5 space-y-4"
        >
          <div>
            <label
              htmlFor="sec-current-password"
              className="block text-xs font-medium text-[#d2cfc8]"
            >
              Current password
            </label>
            <input
              id="sec-current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={isDemo || isChangingPassword}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#151619] px-3.5 text-sm text-[#f5f3ef] focus:border-[#d6b685] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />
            {fieldErrors.currentPassword && (
              <p className="mt-1 text-xs text-rose-400">
                {fieldErrors.currentPassword}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sec-new-password"
                className="block text-xs font-medium text-[#d2cfc8]"
              >
                New password
              </label>
              <input
                id="sec-new-password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isDemo || isChangingPassword}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#151619] px-3.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              />
              {fieldErrors.newPassword && (
                <p className="mt-1 text-xs text-rose-400">
                  {fieldErrors.newPassword}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sec-confirm-password"
                className="block text-xs font-medium text-[#d2cfc8]"
              >
                Confirm new password
              </label>
              <input
                id="sec-confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isDemo || isChangingPassword}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#151619] px-3.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              />
              {fieldErrors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-400">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isDemo || isChangingPassword}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:cursor-not-allowed disabled:bg-[#26282e] disabled:text-[#8b8882]"
            >
              {isChangingPassword && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {isChangingPassword ? 'Updating...' : 'Update password'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Active Sessions / Log out all devices */}
      <section className="rounded-2xl border border-[#22242a] bg-[#181a1f] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#d6b685]" />
              <h2 className="text-base font-semibold text-[#f5f3ef]">
                Active sessions
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#b6b3ac]">
              Revoke all refresh tokens across every browser and device. You
              will need to sign in again.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsLogoutAllModalOpen(true)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
          >
            <LogOut className="h-4 w-4" />
            <span>Log out of all devices</span>
          </button>
        </div>
      </section>

      {/* Confirmation Modal */}
      {isLogoutAllModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-all-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={() => {
              if (!isLoggingOutAll) setIsLogoutAllModalOpen(false);
            }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#2c2f36] bg-[#151619] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <button
                type="button"
                disabled={isLoggingOutAll}
                onClick={() => setIsLogoutAllModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#8b8882] hover:bg-white/5 hover:text-[#f5f3ef]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3
              id="logout-all-title"
              className="mt-4 text-lg font-semibold text-[#f5f3ef]"
            >
              Log out of all devices?
            </h3>
            <p className="mt-2 text-sm text-[#b6b3ac]">
              This invalidates all active sessions on every device, including
              this one.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={isLoggingOutAll}
                onClick={() => setIsLogoutAllModalOpen(false)}
                className="h-10 rounded-xl border border-[#363941] bg-[#1c1e22] px-4 text-sm font-medium text-[#f5f3ef]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoggingOutAll}
                onClick={() => void handleConfirmLogoutAll()}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60"
              >
                {isLoggingOutAll && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                <span>
                  {isLoggingOutAll ? 'Signing out...' : 'Log out all devices'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}