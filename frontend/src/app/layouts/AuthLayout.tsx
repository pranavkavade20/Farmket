import { Outlet, Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import farmketLogoDark from '@/assets/images/farmket_logo_dark.png';
import farmketLogoOrig from '@/assets/images/farmket_logo_orig.png';

const AuthLayout = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        className="flex min-h-[100dvh] w-full items-center justify-center bg-background p-4"
        role="status"
        aria-label="Loading authentication"
      >
        <div className="w-full max-w-[460px] rounded-[var(--radius-xl)] border border-outline-variant bg-surface p-6 min-[600px]:p-8 flex flex-col gap-5">
          <div className="h-10 w-36 mx-auto rounded-[var(--radius-sm)] skeleton-pulse" />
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
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-background p-4 min-[600px]:p-6">
      <div className="w-full max-w-[460px] bg-surface border border-outline-variant p-6 min-[600px]:p-8 rounded-[var(--radius-xl)]">
        <Link
          to="/"
          className="flex items-center justify-center gap-3 mb-6 p-2 rounded-[var(--radius-md)] state focus-ring"
          aria-label="Farmket Home"
        >
          <div className="h-10 w-10 rounded-[var(--radius-md)] overflow-hidden shrink-0">
            <img
              src="/logo.png"
              alt="Farmket Icon"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="relative h-8 flex items-center">
            <img
              src={farmketLogoOrig}
              alt="Farmket"
              className="h-8 w-auto object-contain dark:hidden"
            />
            <img
              src={farmketLogoDark}
              alt="Farmket"
              className="h-8 w-auto object-contain hidden dark:block"
            />
          </div>
        </Link>

        <Outlet />
      </div>
    </div>
  );
};

export default AuthLayout;
