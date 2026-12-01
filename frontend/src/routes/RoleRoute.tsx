import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import type { UserType } from '@/types';
import { RouteLoadingSkeleton } from './PrivateRoute';

interface RoleRouteProps {
  allowedRoles: UserType[];
  redirectTo?: string;
}

const RoleRoute: React.FC<RoleRouteProps> = ({ allowedRoles, redirectTo = '/dashboard' }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <RouteLoadingSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!allowedRoles.includes(user.user_type)) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
};

export default RoleRoute;
