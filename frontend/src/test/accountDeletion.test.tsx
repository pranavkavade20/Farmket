import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authService } from '@/features/auth';
import { ActiveSessionsPanel } from '@/features/dashboard/components/SecuritySessionsSection';
import type { User } from '@/types';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const buyerUser: User = {
  id: 33,
  username: 'buyer33',
  email: 'buyer33@farmket.test',
  first_name: 'Buyer',
  last_name: 'One',
  full_name: 'Buyer One',
  gender: 'female',
  user_type: 'buyer',
  phone_number: '+919876543210',
  address: 'Pune',
  profile_picture: null,
  is_verified: true,
  created_at: '2026-01-15T10:00:00Z',
};

const adminUser: User = {
  ...buyerUser,
  id: 1,
  username: 'admin',
  email: 'admin@farmket.test',
  user_type: 'admin',
};

describe('Web Self-Service Account Deletion Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('access_token', 'tok-access');
    localStorage.setItem('refresh_token', 'tok-refresh');
  });

  it('prevents Admin users from accessing self-service deletion controls', () => {
    render(
      <MemoryRouter>
        <ActiveSessionsPanel user={adminUser} onLogoutAll={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Administrator Account Protection/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete Account/i })).not.toBeInTheDocument();
  });

  it('validates password + DELETE confirmation, handles conflict failures, and signs out on success', async () => {
    const deleteSpy = vi
      .spyOn(authService, 'deleteAccount')
      .mockRejectedValueOnce({
        response: {
          data: {
            detail: 'Cannot delete account while you have active orders.',
          },
        },
      })
      .mockResolvedValueOnce({
        detail: 'Your account has been permanently deleted.',
        user_id: 33,
        audit_log_id: 501,
      });

    render(
      <MemoryRouter>
        <ActiveSessionsPanel user={buyerUser} onLogoutAll={vi.fn()} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Delete Account/i }));

    fireEvent.click(screen.getByRole('button', { name: /Permanently Delete/i }));
    expect(
      await screen.findByText(/Current password is required to delete your account/i)
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/Type DELETE in uppercase to confirm account deletion/i)
    ).toBeInTheDocument();
    expect(deleteSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Current Password/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.change(screen.getByLabelText(/Type "DELETE" to confirm/i), {
      target: { value: 'DELETE' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Permanently Delete/i }));
    expect(
      await screen.findByText(/Cannot delete account while you have active orders\./i)
    ).toBeInTheDocument();
    expect(localStorage.getItem('access_token')).toBe('tok-access');

    fireEvent.click(screen.getByRole('button', { name: /Permanently Delete/i }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledTimes(2);
      expect(localStorage.getItem('access_token')).toBeNull();
      expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true });
    });
  });
});
