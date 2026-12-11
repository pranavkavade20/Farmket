import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import VerifyEmailChangeScreen, {
  extractEmailChangeToken,
} from '../app/(auth)/verify-email-change';
import { verifyEmailChangeApi } from '../api/auth';

const mockReplace = jest.fn();
const mockClearLocalSession = jest.fn(async () => undefined);
let mockSearchParams: { token?: string } = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => mockSearchParams,
}));

jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      brand: { primary: '#16C85A', text: '#075E45', soft: '#E6F9F0' },
      background: { main: '#F7FAF7', surface: '#FFFFFF', container: '#F1F5F3', elevated: '#F0FDF4' },
      border: { subtle: '#E2E8F0', default: '#CBD5E1', strong: '#94A3B8' },
      text: { primary: '#0F172A', secondary: '#475569', muted: '#64748B', onPrimary: '#FFFFFF' },
      status: {
        successMuted: '#DCFCE7',
        successText: '#075E45',
        dangerMuted: '#FEE2E2',
        danger: '#EF4444',
        dangerText: '#B91C1C',
      },
      semantic: { primaryContainer: '#E6F9F0', onPrimaryContainer: '#075E45' },
    },
    radius: { md: 12, xxl: 24, input: 12, pill: 999 },
    typography: {
      fontFamily: { bold: 'System', semibold: 'System', medium: 'System', regular: 'System' },
      sizes: { xs: 11, sm: 13, base: 15, lg: 17, xl: 20, xxl: 24 },
      lineHeights: { tight: 1.2, normal: 1.4, relaxed: 1.6 },
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
    shadows: { card: {}, button: {} },
    isDark: false,
  }),
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    clearLocalSession: mockClearLocalSession,
  }),
}));

jest.mock('../api/auth', () => ({
  verifyEmailChangeApi: jest.fn(),
}));

describe('Mobile Email Change Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = {};
  });

  it('extracts token cleanly from raw tokens, custom scheme URLs, and HTTPS URLs', () => {
    expect(extractEmailChangeToken('abc-123-xyz')).toBe('abc-123-xyz');
    expect(
      extractEmailChangeToken('mobile://verify-email-change?token=tok_custom_scheme')
    ).toBe('tok_custom_scheme');
    expect(
      extractEmailChangeToken('https://app.farmket.com/verify-email-change?token=tok_https')
    ).toBe('tok_https');
  });

  it('auto-verifies deep-linked token, clears local session, and navigates to login', async () => {
    mockSearchParams = { token: 'deep-token-99' };
    (verifyEmailChangeApi as jest.Mock).mockResolvedValueOnce({
      detail: 'Email address updated cleanly.',
    });

    const { getByText } = await render(<VerifyEmailChangeScreen />);

    await waitFor(() => {
      expect(verifyEmailChangeApi).toHaveBeenCalledWith('deep-token-99');
      expect(mockClearLocalSession).toHaveBeenCalledTimes(1);
      expect(getByText('Email Change Confirmed')).toBeTruthy();
    });

    await fireEvent.press(getByText('Sign In with New Email'));
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/login');
  });

  it('surfaces expired/invalid token error banner cleanly on manual verification failure', async () => {
    (verifyEmailChangeApi as jest.Mock).mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { detail: 'Confirmation link has already been used or expired.' } },
    });

    const { getByPlaceholderText, getAllByText, getByText, queryByText } = await render(
      <VerifyEmailChangeScreen />
    );

    await fireEvent.changeText(
      getByPlaceholderText('Paste token or verification URL'),
      'expired-token'
    );
    const confirmButtons = getAllByText('Confirm Email Change');
    await fireEvent.press(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(verifyEmailChangeApi).toHaveBeenCalledWith('expired-token');
      expect(
        getByText('Confirmation link has already been used or expired.')
      ).toBeTruthy();
      expect(queryByText('Email Change Confirmed')).toBeNull();
    });
  });
});
