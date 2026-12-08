import { Outlet, Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useTheme } from '@/context';
import { AppIcon } from '@/components/ui';

const AuthLayout = () => {
  const { user, loading } = useAuth();
  const { isDark, toggle: toggleTheme } = useTheme();

  if (loading) {
    return (
      <div
        className="flex min-h-[100dvh] w-full items-center justify-center bg-background p-4"
        role="status"
        aria-label="Loading authentication"
      >
        <div className="w-full max-w-[420px] rounded-[22px] border border-outline-variant bg-surface p-6 min-[600px]:p-8 shadow-e2 flex flex-col gap-5">
          <div className="h-9 w-36 mx-auto rounded-[var(--radius-sm)] skeleton-pulse" />
          <div className="h-6 w-48 mx-auto rounded-[var(--radius-sm)] skeleton-pulse" />
          <div className="h-12 w-full rounded-[14px] skeleton-pulse" />
          <div className="h-12 w-full rounded-[14px] skeleton-pulse" />
          <div className="h-12 w-full rounded-xl skeleton-pulse" />
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="relative min-h-[100dvh] w-full flex flex-col bg-background text-on-surface overflow-x-clip">
      {/* Subtle WhatsApp/Meta Web ambient backdrop using existing Farmket brand tokens */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-40 left-1/2 -translate-x-1/2 h-[460px] w-[880px] rounded-full blur-3xl opacity-55 dark:opacity-30"
          style={{
            background:
              'radial-gradient(closest-side, color-mix(in srgb, var(--color-primary) 12%, transparent), transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 right-[-8%] h-[360px] w-[520px] rounded-full blur-3xl opacity-45 dark:opacity-25"
          style={{
            background:
              'radial-gradient(closest-side, color-mix(in srgb, var(--color-brand-secondary) 10%, transparent), transparent 72%)',
          }}
        />
      </div>

      <a href="#auth-main-content" className="skip-link">
        Skip to authentication form
      </a>

      {/* Minimalist Top Utility Bar */}
      <header className="relative z-10 w-full px-4 min-[600px]:px-8 pt-4 pb-2 flex items-center justify-between max-w-[1160px] mx-auto shrink-0">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-2 min-h-[var(--size-control-h)] px-3.5 -ml-2 rounded-full type-label text-on-surface-variant hover:text-on-surface hover:bg-surface/80 state focus-ring touch-target transition-standard"
        >
          <AppIcon name="arrow-left" size="sm" />
          <span>Back to Marketplace</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="hidden min-[600px]:inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-surface/80 border border-outline-variant/80 type-caption text-on-surface-variant">
            <AppIcon name="shield-check" size="xs" className="text-brand-text" />
            <span>Direct Farm Network</span>
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full inline-grid place-items-center bg-surface/80 border border-outline-variant/80 text-on-surface-variant hover:text-on-surface transition-standard state focus-ring touch-target cursor-pointer"
          >
            <AppIcon name={isDark ? 'sun' : 'moon'} size="nav" />
          </button>
        </div>
      </header>

      {/* Adaptive Centered Main Stage (Split on Login desktop, Centered Card on other flows) */}
      <main
        id="auth-main-content"
        tabIndex={-1}
        className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-6 min-[600px]:px-6 min-[600px]:py-10 focus:outline-none"
      >
        <div className="w-full flex flex-col items-center justify-center">
          <Outlet />
        </div>
      </main>

      {/* Meta-style Compact Footer Links */}
      <footer className="relative z-10 w-full px-4 pb-6 pt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 type-caption text-on-surface-variant">
        <Link
          to="/about"
          className="hover:text-on-surface hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
        >
          About
        </Link>
        <Link
          to="/marketplace"
          className="hover:text-on-surface hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
        >
          Marketplace
        </Link>
        <Link
          to="/feed"
          className="hover:text-on-surface hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
        >
          Community
        </Link>
        <Link
          to="/terms"
          className="hover:text-on-surface hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
        >
          Terms
        </Link>
        <Link
          to="/privacy"
          className="hover:text-on-surface hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
        >
          Privacy
        </Link>
        <span className="w-full text-center mt-1 text-on-surface-variant/80">
          &copy; {new Date().getFullYear()} Farmket from Farm to Table
        </span>
      </footer>
    </div>
  );
};

export default AuthLayout;
