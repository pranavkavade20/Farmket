import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminGovernance from '@/features/admin/pages/AdminGovernance';
import { adminGovernanceService } from '@/features/admin/services/adminGovernanceService';
import type { FarmerProfileData } from '@/features/farmer/services/farmerService';

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      username: 'superadmin',
      email: 'admin@farmket.test',
      first_name: 'Platform',
      last_name: 'Admin',
      full_name: 'Platform Admin',
      gender: 'others',
      user_type: 'admin',
      phone_number: '',
      address: '',
      profile_picture: null,
      is_verified: true,
      created_at: '2026-12-01T10:00:00Z',
    },
  }),
}));

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

const pendingFarmerProfile: FarmerProfileData = {
  id: 12,
  user: {
    id: 42,
    username: 'sahyadri',
    email: 'sahyadri@farmket.test',
    first_name: 'Rahul',
    last_name: 'Patil',
    full_name: 'Rahul Patil',
    gender: 'male',
    user_type: 'farmer',
    is_verified: true,
    created_at: '2026-12-01T10:00:00Z',
  },
  farm_name: 'Sahyadri Agro',
  farm_size: 8,
  location: 'Nashik',
  description: 'Organic family farm',
  organic_certified: true,
  verification_status: 'pending',
  is_farmer_verified: false,
  rating: 4.5,
  total_sales: 0,
};

describe('Web Admin Governance Workflows', () => {
  beforeEach(() => {
    vi.spyOn(adminGovernanceService, 'getVerificationQueue').mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [pendingFarmerProfile],
    });
    vi.spyOn(adminGovernanceService, 'getUsers').mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    vi.spyOn(adminGovernanceService, 'getAuditLogs').mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
  });

  it('enforces >=5-character rejection reasons before invoking farmer reject API', async () => {
    const rejectSpy = vi.spyOn(adminGovernanceService, 'rejectFarmer').mockResolvedValue({
      ...pendingFarmerProfile,
      verification_status: 'rejected',
    });

    render(
      <MemoryRouter>
        <AdminGovernance />
      </MemoryRouter>
    );

    const farmLabels = await screen.findAllByText('Sahyadri Agro');
    expect(farmLabels.length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: /^Reject$/i })[0]);

    const reasonField = await screen.findByPlaceholderText(
      /Explain what documents or farm details are missing/i
    );
    fireEvent.change(reasonField, { target: { value: 'no' } });
    fireEvent.click(screen.getByRole('button', { name: /^Confirm$/i }));

    expect(
      await screen.findByText(/Please enter a clear reason of at least 5 characters/i)
    ).toBeInTheDocument();
    expect(rejectSpy).not.toHaveBeenCalled();

    fireEvent.change(reasonField, { target: { value: 'Farm location mismatch in records.' } });
    fireEvent.click(screen.getByRole('button', { name: /^Confirm$/i }));

    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledWith(12, 'Farm location mismatch in records.');
    });
  });
});
