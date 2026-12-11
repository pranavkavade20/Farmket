import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import PrivateRoute from '@/routes/PrivateRoute';
import RoleRoute from '@/routes/RoleRoute';
import type { User } from '@/types';

const mockUseAuth = vi.fn();

vi.mock('@/features/auth', () => ({
  useAuth: () => mockUseAuth(),
}));

const makeUser = (userType: User['user_type']): User => ({
  id: 1,
  username: `${userType}_user`,
  email: `${userType}@farmket.test`,
  first_name: 'Test',
  last_name: 'User',
  full_name: 'Test User',
  gender: 'others',
  user_type: userType,
  phone_number: '+919876543210',
  address: 'Pune',
  profile_picture: null,
  is_verified: true,
  created_at: '2026-12-01T10:00:00Z',
});

describe('Web Auth & Role Route Guards', () => {
  it('redirects unauthenticated visitors away from PrivateRoute to /login', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<PrivateRoute />}>
            <Route path="/dashboard" element={<div>Private Workspace</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Private Workspace')).not.toBeInTheDocument();
  });

  it('blocks buyer accounts from admin RoleRoute and redirects cleanly', () => {
    mockUseAuth.mockReturnValue({ user: makeUser('buyer'), loading: false });

    render(
      <MemoryRouter initialEntries={['/dashboard/admin/governance']}>
        <Routes>
          <Route path="/dashboard" element={<div>Standard Dashboard</div>} />
          <Route element={<RoleRoute allowedRoles={['admin']} />}>
            <Route
              path="/dashboard/admin/governance"
              element={<div>Admin Governance Console</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Standard Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Admin Governance Console')).not.toBeInTheDocument();
  });

  it('allows admin accounts onto admin RoleRoute cleanly', () => {
    mockUseAuth.mockReturnValue({ user: makeUser('admin'), loading: false });

    render(
      <MemoryRouter initialEntries={['/dashboard/admin/governance']}>
        <Routes>
          <Route path="/dashboard" element={<div>Standard Dashboard</div>} />
          <Route element={<RoleRoute allowedRoles={['admin']} />}>
            <Route
              path="/dashboard/admin/governance"
              element={<div>Admin Governance Console</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Admin Governance Console')).toBeInTheDocument();
  });
});
