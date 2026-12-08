import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('Swaply ErrorBoundary caught an error:', error, errorInfo);
    }
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
    if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
      window.location.reload();
    }
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
    if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page,#111215)] px-4 py-12 text-[var(--text-primary,#f5f3ef)]">
        <div className="w-full max-w-md rounded-3xl border border-[var(--border-subtle,#26282e)] bg-[var(--bg-surface,#151619)] p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d6b685]/40 bg-[#24201a] text-[#d6b685]">
            <AlertTriangle className="h-7 w-7" />
          </div>

          <p className="mt-5 text-xs font-semibold tracking-wider text-[#d6b685] uppercase">
            Swaply Recovery
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted,#b6b3ac)]">
            An unexpected error interrupted this view. Your session and saved
            items remain safe — reload the page or return home.
          </p>

          {this.state.errorMessage && (
            <p className="mt-4 rounded-xl border border-[var(--border-subtle,#26282e)] bg-[var(--bg-elevated,#1b1d22)] px-3.5 py-2 font-mono text-xs text-[var(--text-muted,#9c9992)]">
              {this.state.errorMessage}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#d6b685] px-5 text-sm font-semibold text-[#141414] transition hover:bg-[#e2c598]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reload page</span>
            </button>

            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle,#2c2f36)] bg-[var(--bg-elevated,#1b1d22)] px-5 text-sm font-semibold text-[var(--text-primary,#f5f3ef)] transition hover:border-[#d6b685]/60 hover:text-[#d6b685]"
            >
              <Home className="h-4 w-4" />
              <span>Go home</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}