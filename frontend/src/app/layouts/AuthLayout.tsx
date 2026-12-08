import { Outlet, Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { AppIcon } from '@/components/icons';
import farmketLogo from '@/assets/images/farmket_logo.png';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';

const AuthLayout = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        className="flex min-h-[100dvh] w-full items-center justify-center bg-background p-4"
        role="status"
        aria-label="Loading authentication"
      >
        <div className="w-full max-w-[480px] rounded-[var(--radius-dialog)] border border-outline-variant bg-surface p-6 min-[600px]:p-8 shadow-e1 flex flex-col gap-5">
          <div className="h-9 w-36 mx-auto rounded-[var(--radius-sm)] skeleton-pulse" />
          <div className="h-7 w-48 mx-auto rounded-[var(--radius-sm)] skeleton-pulse" />
          <div className="h-[var(--size-field-h)] w-full rounded-[var(--radius-input)] skeleton-pulse" />
          <div className="h-[var(--size-field-h)] w-full rounded-[var(--radius-input)] skeleton-pulse" />
          <div className="h-[var(--size-control-h)] w-full rounded-[var(--radius-button)] skeleton-pulse" />
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-background text-on-surface">
      <a href="#auth-main-content" className="skip-link">
        Skip to authentication form
      </a>

      {/* Compact Top Navigation Return Bar */}
      <header className="w-full px-4 min-[600px]:px-6 pt-4 flex items-center justify-between max-w-[var(--size-content-max)] mx-auto shrink-0">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] -ml-[var(--space-3)] rounded-[var(--radius-button)] type-label text-on-surface-variant hover:text-on-surface state focus-ring touch-target transition-standard"
        >
          <AppIcon name="arrow-left" size="sm" />
          <span>Back to Marketplace</span>
        </Link>
      </header>

      {/* Centered Authentication Card */}
      <main
        id="auth-main-content"
        tabIndex={-1}
        className="flex-1 flex flex-col items-center justify-center px-4 py-6 min-[600px]:px-6 min-[600px]:py-10 focus:outline-none"
      >
        <div className="w-full max-w-[480px] bg-surface border border-outline-variant p-6 min-[600px]:p-8 rounded-[var(--radius-dialog)] shadow-e1">
          <Link
            to="/"
            className="flex items-center justify-center mb-6 py-1.5 px-3 mx-auto w-fit rounded-[var(--radius-md)] state focus-ring"
            aria-label="Farmket Home"
          >
            <img
              src={farmketLogo}
              alt="Farmket"
              className="h-8 min-[600px]:h-9 w-auto object-contain dark:hidden"
            />
            <img
              src={farmketLogoDark}
              alt="Farmket"
              className="h-8 min-[600px]:h-9 w-auto object-contain hidden dark:block"
            />
          </Link>

          <Outlet />
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 type-caption text-on-surface-variant">
          <span>&copy; {new Date().getFullYear()} Farmket</span>
          <span aria-hidden="true">•</span>
          <Link
            to="/terms"
            className="hover:text-on-surface hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
          >
            Terms
          </Link>
          <span aria-hidden="true">•</span>
          <Link
            to="/privacy"
            className="hover:text-on-surface hover:underline underline-offset-4 rounded-[var(--radius-xs)] focus-ring"
          >
            Privacy
          </Link>
        </footer>
      </main>
    </div>
  );
};

export default AuthLayout;
