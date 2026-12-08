import { Loader2, ShoppingBag } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAppDispatch } from '../app/hooks';
import { useRegisterMutation } from '../features/auth/authApi';
import { ToastViewport } from '../shared/toast/ToastViewport';
import { pushToast } from '../shared/toast/toastSlice';
import { parseApiError } from '../shared/utils/apiError';

const registerFormSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be at most 30 characters')
    .regex(
      /^[a-zA-Z0-9_]+$/,
      'Only letters, numbers, and underscores are allowed'
    ),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
});

type RegisterField = 'firstName' | 'lastName' | 'username' | 'email' | 'password';

const REGISTER_FIELDS: ReadonlySet<string> = new Set<RegisterField>([
  'firstName',
  'lastName',
  'username',
  'email',
  'password',
]);

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const [registerUser, { isLoading }] = useRegisterMutation();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<RegisterField, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = registerFormSchema.safeParse({
      firstName,
      lastName,
      username,
      email,
      password,
    });

    if (!parsed.success) {
      const nextErrors: Partial<Record<RegisterField, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (REGISTER_FIELDS.has(key)) {
          const typedKey = key as RegisterField;
          if (!nextErrors[typedKey]) {
            nextErrors[typedKey] = issue.message;
          }
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    try {
      const res = await registerUser(parsed.data).unwrap();
      dispatch(
        pushToast({
          variant: 'success',
          title: `Welcome to Swaply, ${res.data.user.firstName}!`,
        })
      );
      const from =
        typeof (location.state as { from?: unknown } | null)?.from === 'string'
          ? (location.state as { from: string }).from
          : '/';
      navigate(from.startsWith('/') && !from.startsWith('//') ? from : '/', {
        replace: true,
      });
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Could not create your account.');

      if (apiErr.status === 409 && apiErr.conflictFields.length > 0) {
        const nextErrors: Partial<Record<RegisterField, string>> = {};
        for (const field of apiErr.conflictFields) {
          if (field === 'email') {
            nextErrors.email = 'This email address is already registered';
          } else if (field === 'username') {
            nextErrors.username = 'This username is already taken';
          }
        }
        setFieldErrors(nextErrors);
        return;
      }

      const fieldErrorEntries = Object.entries(apiErr.fieldErrors);
      if (fieldErrorEntries.length > 0) {
        const nextErrors: Partial<Record<RegisterField, string>> = {};
        for (const [key, msg] of fieldErrorEntries) {
          if (REGISTER_FIELDS.has(key)) {
            nextErrors[key as RegisterField] = msg;
          }
        }
        setFieldErrors(nextErrors);
        return;
      }

      setFormError(apiErr.message);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[#0e0f11] text-[#f5f3ef]">
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-30"
        style={{ backgroundImage: "url('/images/signup-scene.png')" }}
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#0e0f11]/95 via-[#0e0f11]/85 to-[#0e0f11]/95" />

      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Link to="/" className="mb-6 inline-flex items-center gap-2.5 self-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d6b685] text-[#141414]">
            <ShoppingBag className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <span className="text-lg font-semibold tracking-tight">Swaply</span>
        </Link>

        <div className="rounded-3xl border border-[#2a2d34] bg-[#151619]/95 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <h1 className="text-2xl font-bold text-[#f5f3ef]">Create account</h1>
          <p className="mt-1 text-sm text-[#b6b3ac]">
            Join Swaply to buy and sell curated finds.
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              {formError}
            </div>
          )}

          <form
            onSubmit={(e) => void handleSubmit(e)}
            noValidate
            className="mt-6 space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-first-name"
                  className="block text-xs font-medium text-[#d2cfc8]"
                >
                  First name
                </label>
                <input
                  id="reg-first-name"
                  type="text"
                  autoComplete="given-name"
                  placeholder="Alex"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none"
                />
                {fieldErrors.firstName && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.firstName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-last-name"
                  className="block text-xs font-medium text-[#d2cfc8]"
                >
                  Last name
                </label>
                <input
                  id="reg-last-name"
                  type="text"
                  autoComplete="family-name"
                  placeholder="Morgan"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none"
                />
                {fieldErrors.lastName && (
                  <p className="mt-1 text-xs text-rose-400">
                    {fieldErrors.lastName}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-username"
                className="block text-xs font-medium text-[#d2cfc8]"
              >
                Username
              </label>
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                placeholder="alex_morgan"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none"
              />
              {fieldErrors.username && (
                <p className="mt-1 text-xs text-rose-400">
                  {fieldErrors.username}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-medium text-[#d2cfc8]"
              >
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-rose-400">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-medium text-[#d2cfc8]"
              >
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#2c2f36] bg-[#1b1d22] px-3.5 text-sm text-[#f5f3ef] placeholder-[#7e7b75] focus:border-[#d6b685] focus:outline-none"
              />
              {fieldErrors.password && (
                <p className="mt-1 text-xs text-rose-400">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#d6b685] text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:opacity-60"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isLoading ? 'Creating account...' : 'Sign up'}</span>
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[#b6b3ac]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-[#d6b685] hover:text-[#e2c598]"
            >
              Sign in →
            </Link>
          </p>
        </div>
      </div>

      <ToastViewport />
    </div>
  );
}