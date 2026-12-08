import { Compass, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="inline-flex items-center rounded-full border border-[#d6b685]/40 bg-[#24201a] px-4 py-1 text-xs font-semibold tracking-wider text-[#d6b685] uppercase">
        Error 404
      </div>

      <h1 className="mt-5 text-3xl font-bold tracking-tight text-[var(--text-primary,#f5f3ef)] sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-muted,#b6b3ac)]">
        The link you followed may be broken, outdated, or moved. Head back to
        the marketplace home or browse available listings.
      </p>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Link
          to="/"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
        >
          <Home className="h-4 w-4" />
          <span>Go home</span>
        </Link>

        <Link
          to="/discover"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle,#2c2f36)] bg-[var(--bg-elevated,#1b1d22)] px-5 text-sm font-semibold text-[var(--text-primary,#f5f3ef)] transition hover:border-[#d6b685]/60 hover:text-[#d6b685]"
        >
          <Compass className="h-4 w-4" />
          <span>Explore Discover</span>
        </Link>
      </div>
    </div>
  );
}