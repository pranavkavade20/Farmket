import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';

export const RouteLoadingSkeleton: React.FC = () => (
  <div
    className="flex min-h-[100dvh] w-full bg-background text-on-surface"
    role="status"
    aria-busy="true"
    aria-label="Loading"
  >
    {/* Expanded Desktop Drawer Skeleton (>=840px) */}
    <aside
      aria-hidden="true"
      className="hidden min-[840px]:flex w-[var(--size-drawer-w)] shrink-0 flex-col gap-3 p-4"
    >
      <div className="h-9 w-32 rounded-[var(--radius-sm)] skeleton-pulse mb-2" />
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="h-12 w-full rounded-[var(--radius-full)] skeleton-pulse" />
      ))}
    </aside>

    {/* Workspace Frame Skeleton */}
    <div className="flex-1 min-w-0 flex flex-col">
      <div
        aria-hidden="true"
        className="h-[var(--size-topbar-h)] px-4 flex items-center justify-between gap-3"
      >
        <div className="h-[var(--size-search-h)] flex-1 max-w-md rounded-[var(--radius-search)] skeleton-pulse" />
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-[var(--size-control-h)] w-[var(--size-control-h)] rounded-full skeleton-pulse" />
          <div className="h-8 w-8 rounded-full skeleton-pulse" />
        </div>
      </div>

      <div
        aria-hidden="true"
        className="flex-1 bg-surface border border-outline-variant rounded-[var(--radius-panel)] p-4 min-[600px]:p-6 min-[840px]:mr-4 min-[840px]:mb-4 flex flex-col gap-6"
      >
        <div className="h-36 w-full rounded-[var(--radius-card)] skeleton-pulse" />
        <div className="grid grid-cols-1 min-[600px]:grid-cols-3 gap-4">
          {[0, 1, 2].map((card) => (
            <div key={card} className="h-28 rounded-[var(--radius-card)] skeleton-pulse" />
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((line) => (
            <div key={line} className="h-14 w-full rounded-[var(--radius-card)] skeleton-pulse" />
          ))}
        </div>
      </div>
    </div>

    <span className="sr-only">Loading…</span>
  </div>
);

interface PrivateRouteProps {
  redirectTo?: string;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ redirectTo = '/login' }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <RouteLoadingSkeleton />;
  }

  if (!user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  return <Outlet />;
};

export default PrivateRoute;
