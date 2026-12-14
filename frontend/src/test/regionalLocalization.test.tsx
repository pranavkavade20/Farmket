import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';
import mr from '@/i18n/locales/mr.json';
import { I18nProvider, normalizeLocale, translateKey } from '@/i18n/I18nContext';
import { PublicNavbar } from '@/components/common/PublicNavbar';

const mockUpdateProfile = vi.fn();
const mockUpdateUser = vi.fn();

let mockAuthUser: {
  id: number;
  username: string;
  email: string;
  user_type: 'buyer' | 'farmer';
  preferred_language?: 'en' | 'hi' | 'mr';
} | null = {
  id: 50,
  username: 'buyer_demo',
  email: 'buyer@farmket.test',
  user_type: 'buyer',
  preferred_language: 'en',
};

vi.mock('@/context', () => ({
  useTheme: () => ({ mode: 'system', setMode: vi.fn(), isDark: false, toggle: vi.fn() }),
}));

vi.mock('@/features/buyer', () => ({
  useCart: () => ({ itemCount: 0 }),
}));

vi.mock('@/features/crops/cropsApi', () => ({
  useGetReservationsQuery: () => ({ data: [] }),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockAuthUser, updateUser: mockUpdateUser, logout: vi.fn() }),
  authService: {
    updateProfile: (...args: unknown[]) => mockUpdateProfile(...args),
  },
}));

vi.mock('@/components/common/NotificationCenter', () => ({
  default: () => <div data-testid="notif-center" />,
}));

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') {
      keys.push(...flattenKeys(v as Record<string, unknown>, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

describe('P7-LOC-01 Regional Localization (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockAuthUser = {
      id: 50,
      username: 'buyer_demo',
      email: 'buyer@farmket.test',
      user_type: 'buyer',
      preferred_language: 'en',
    };
  });

  it('maintains identical key parity and fallback across en, hi, and mr locales', () => {
    const enKeys = flattenKeys(en);
    const hiKeys = flattenKeys(hi);
    const mrKeys = flattenKeys(mr);
    expect(hiKeys).toEqual(enKeys);
    expect(mrKeys).toEqual(enKeys);

    expect(normalizeLocale('mr')).toBe('mr');
    expect(normalizeLocale('invalid')).toBe('en');
    expect(translateKey('hi', 'non.existent.key', 'Fallback')).toBe('Fallback');
  });

  it('switches UI labels live across English, Hindi, and Marathi and persists to profile', async () => {
    const user = userEvent.setup();
    mockUpdateProfile.mockResolvedValue({ ...mockAuthUser, preferred_language: 'hi' });

    render(
      <MemoryRouter>
        <I18nProvider>
          <PublicNavbar />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Marketplace')).toBeInTheDocument();

    const menuTrigger = screen.getByRole('button', { name: 'User navigation menu' });
    await user.click(menuTrigger);

    const select = await screen.findByLabelText('Language');
    await user.selectOptions(select, 'hi');

    await waitFor(() => {
      expect(screen.getByText('बाज़ार')).toBeInTheDocument();
      expect(window.localStorage.getItem('farmket.locale')).toBe('hi');
      expect(mockUpdateProfile).toHaveBeenCalledWith({ preferred_language: 'hi' });
    });

    await user.selectOptions(select, 'mr');
    await waitFor(() => {
      expect(screen.getByText('बाजारपेठ')).toBeInTheDocument();
    });
  });
});
