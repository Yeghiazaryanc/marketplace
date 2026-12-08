import { Check, Loader2, ShoppingBag, Sparkles } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAppDispatch } from '../app/hooks';
import {
  useDemoLoginMutation,
  useLoginMutation,
} from '../features/auth/authApi';
import type { DemoRole } from '../features/auth/authTypes';
import { ToastViewport } from '../shared/toast/ToastViewport';
import { pushToast } from '../shared/toast/toastSlice';
import { parseApiError } from '../shared/utils/apiError';

const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginField = 'email' | 'password';

function getSafeReturnUrl(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof (state as { from: unknown }).from === 'string'
  ) {
    const candidate = (state as { from: string }).from;
    if (candidate.startsWith('/') && !candidate.startsWith('//')) {
      return candidate;
    }
  }
  return '/';
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const returnTo = getSafeReturnUrl(location.state);

  const [login, { isLoading: isSigningIn }] = useLoginMutation();
  const [demoLogin] = useDemoLoginMutation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<LoginField, string>>>({});
  const [activeDemoRole, setActiveDemoRole] = useState<DemoRole | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: Partial<Record<LoginField, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === 'email' || field === 'password') && !nextErrors[field]) {
          nextErrors[field] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    try {
      const res = await login(parsed.data).unwrap();
      dispatch(
        pushToast({
          variant: 'success',
          title: `Welcome back, ${res.data.user.firstName}`,
        })
      );
      navigate(returnTo, { replace: true });
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Invalid email or password');
      setFormError(apiErr.message);
    }
  };

  const handleDemoLogin = async (role: DemoRole) => {
    setFormError(null);
    setFieldErrors({});
    setActiveDemoRole(role);
    try {
      const res = await demoLogin({ role }).unwrap();
      dispatch(
        pushToast({
          variant: 'success',
          title: `Signed in as Demo ${role === 'BUYER' ? 'Buyer' : 'Seller'}`,
          description: `Exploring Swaply as ${res.data.user.firstName} ${res.data.user.lastName}`,
        })
      );
      navigate(returnTo, { replace: true });
    } catch (err: unknown) {
      const apiErr = parseApiError(err, 'Unable to start demo session.');
      setFormError(apiErr.message);
    } finally {
      setActiveDemoRole(null);
    }
  };

  const isBusy = isSigningIn || activeDemoRole !== null;

  return (
    <div className="relative flex min-h-screen flex-col bg-[#0e0f11] text-[#f5f3ef]">
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-35"
        style={{ backgroundImage: "url('/images/signin-scene.png')" }}
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#0e0f11]/90 via-[#0e0f11]/75 to-[#0e0f11]/95" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <div className="mb-8 max-w-md lg:mb-0">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d6b685] text-[#141414]">
              <ShoppingBag className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <span className="text-lg font-semibold tracking-tight">Swaply</span>
          </Link>

          <p className="mt-8 text-[11px] font-semibold tracking-[0.22em] text-[#d6b685] uppercase">
            Good finds. New beginnings.
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#f5f3ef] sm:text-5xl">
            Welcome Back
          </h1>
          <p className="mt-3 text-base text-[#c7c4bc]">
            Sign in to continue to Swaply. Your next great find is waiting.
          </p>

          <ul className="mt-8 space-y-2.5 rounded-2xl border border-white/10 bg-[#151619]/75 p-5 text-sm text-[#e5e2dc] backdrop-blur">
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-[#d6b685]" />
              Discover curated pre-owned finds
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-[#d6b685]" />
              Save your favorites across devices
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-[#d6b685]" />
              Buy, sell, and connect safely
            </li>
          </ul>
        </div>

        <div className="w-full max-w-md rounded-3xl border border-[#2a2d34] bg-[#151619]/95 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <h2 className="text-2xl font-bold text-[#f5f3ef]">Sign in</h2>
          <p className="mt-1 text-sm text-[#b6b3ac]">
            Enter your email and password to access your account.
          </p>

          <div className="mt-6 rounded-2xl border border-[#d6b685]/30 bg-[#1f1c16] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#d6b685] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Instant Portfolio Demo</span>
            </div>
            <p className="mt-1 text-xs text-[#c7c4bc]">
              Try the live marketplace in one click — no signup required.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleDemoLogin('BUYER')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6b685]/40 bg-[#2a241b] px-3 py-2.5 text-xs font-semibold text-[#f5f3ef] transition hover:border-[#d6b685] hover:bg-[#342d23] disabled:opacity-50"
              >
                {activeDemoRole === 'BUYER' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d6b685]" />
                ) : null}
                <span>Continue as Demo Buyer</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleDemoLogin('SELLER')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6b685]/40 bg-[#2a241b] px-3 py-2.5 text-xs font-semibold text-[#f5f3ef] transition hover:border-[#d6b685] hover:bg-[#342d23] disabled:opacity-50"
              >
                {activeDemoRole === 'SELLER' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d6b685]" />
                ) : null}
                <span>Continue as Demo Seller</span>
              </button>
            </div>
          </div>

          <div className="my-5 flex items-center gap-3 text-xs text-[#8b8882]">
            <div className="h-px flex-1 bg-[#26282e]" />
            <span>or sign in with email</span>
            <div className="h-px flex-1 bg-[#26282e]" />
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              {formError}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[#d2cfc8]"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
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
                htmlFor="login-password"
                className="block text-xs font-medium text-[#d2cfc8]"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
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
              disabled={isBusy}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#d6b685] text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598] disabled:opacity-60"
            >
              {isSigningIn && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSigningIn ? 'Signing in...' : 'Sign in'}</span>
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[#b6b3ac]">
            New to Swaply?{' '}
            <Link
              to="/register"
              state={{ from: returnTo }}
              className="font-medium text-[#d6b685] hover:text-[#e2c598]"
            >
              Create an account →
            </Link>
          </p>
        </div>
      </div>

      <ToastViewport />
    </div>
  );
}