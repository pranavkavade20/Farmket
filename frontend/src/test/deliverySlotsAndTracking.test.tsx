import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n/I18nContext';
import { DeliverySlotPicker } from '@/features/orders/components/DeliverySlotPicker';
import { isSafeTrackingUrl } from '@/features/orders/services/deliverySlotService';
import AdminDeliverySlots from '@/features/admin/pages/AdminDeliverySlots';

const mockGetAvailableSlots = vi.fn();
const mockGetAdminSlots = vi.fn();
const mockGenerateDefaultSlots = vi.fn();

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 1, user_type: 'admin', username: 'admin_demo', email: 'admin@farmket.test' },
    updateUser: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock('@/features/orders/services/deliverySlotService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/orders/services/deliverySlotService')>();
  return {
    ...actual,
    deliverySlotService: {
      ...actual.deliverySlotService,
      getAvailableSlots: (...args: unknown[]) => mockGetAvailableSlots(...args),
      getAdminSlots: (...args: unknown[]) => mockGetAdminSlots(...args),
      generateDefaultSlots: (...args: unknown[]) => mockGenerateDefaultSlots(...args),
    },
  };
});

describe('Delivery Slots & Shipment Tracking (P8-LOG-01 / FR-044)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockGetAvailableSlots.mockResolvedValue({
      timezone: 'Asia/Kolkata',
      results: [
        {
          id: 1,
          slot_date: '2026-12-26',
          window_code: 'morning',
          label: 'Morning',
          start_time: '07:00:00',
          end_time: '10:00:00',
          capacity: 20,
          reserved_count: 2,
          remaining_capacity: 18,
          cutoff_hours: 2,
          cutoff_at: '2026-12-26T05:00:00+05:30',
          is_active: true,
          is_expired: false,
          is_available: true,
          timezone: 'Asia/Kolkata',
          created_at: '2026-12-25T10:00:00Z',
          updated_at: '2026-12-25T10:00:00Z',
        },
        {
          id: 2,
          slot_date: '2026-12-26',
          window_code: 'evening',
          label: 'Evening',
          start_time: '17:00:00',
          end_time: '20:00:00',
          capacity: 20,
          reserved_count: 20,
          remaining_capacity: 0,
          cutoff_hours: 2,
          cutoff_at: '2026-12-26T15:00:00+05:30',
          is_active: true,
          is_expired: false,
          is_available: false,
          timezone: 'Asia/Kolkata',
          created_at: '2026-12-25T10:00:00Z',
          updated_at: '2026-12-25T10:00:00Z',
        },
      ],
    });
    mockGetAdminSlots.mockResolvedValue({
      timezone: 'Asia/Kolkata',
      summary: { active_slots: 2, full_slots: 1, total_capacity: 40, total_reserved: 22 },
      results: [
        {
          id: 1,
          slot_date: '2026-12-26',
          window_code: 'morning',
          label: 'Morning',
          start_time: '07:00:00',
          end_time: '10:00:00',
          capacity: 20,
          reserved_count: 2,
          remaining_capacity: 18,
          cutoff_hours: 2,
          cutoff_at: '2026-12-26T05:00:00+05:30',
          is_active: true,
          is_expired: false,
          is_available: true,
          timezone: 'Asia/Kolkata',
          created_at: '2026-12-25T10:00:00Z',
          updated_at: '2026-12-25T10:00:00Z',
        },
      ],
    });
    mockGenerateDefaultSlots.mockResolvedValue({ created: 21, skipped: 0, days: 7 });
  });

  it('validates safe tracking URLs only', () => {
    expect(isSafeTrackingUrl('https://track.example.com/123')).toBe(true);
    expect(isSafeTrackingUrl('http://courier.in/t/1')).toBe(true);
    expect(isSafeTrackingUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeTrackingUrl('data:text/html,hi')).toBe(false);
    expect(isSafeTrackingUrl('')).toBe(false);
  });

  it('renders available & disabled full slots and prebooking notice', async () => {
    const onSelectSlot = vi.fn();
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <DeliverySlotPicker selectedSlotId={null} onSelectSlot={onSelectSlot} hasPrebookingItems />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('18 left')).toBeInTheDocument();
      expect(screen.getByText('Full')).toBeInTheDocument();
    });
    expect(
      screen.getByText(/preferred delivery window once harvest is ready/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Morning/i }));
    expect(onSelectSlot).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
    expect(screen.getByRole('button', { name: /Evening/i })).toBeDisabled();
  });

  it('renders AdminDeliverySlots and calls generate default 7 days', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <I18nProvider>
          <AdminDeliverySlots />
        </I18nProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('2 / 20')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Generate Next 7 Days' }));
    await waitFor(() => {
      expect(mockGenerateDefaultSlots).toHaveBeenCalledWith({
        days: 7,
        capacity: 20,
        cutoff_hours: 2,
      });
    });
  });
});
