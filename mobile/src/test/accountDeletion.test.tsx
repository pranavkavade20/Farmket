import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import ProfileScreen from '../app/(tabs)/profile';
import { deleteAccountApi } from '../api/auth';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockClearLocalSession = jest.fn(async () => undefined);

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: undefined, refetch: jest.fn(async () => undefined) }),
}));

jest.mock('../context/ThemeContext', () => {
  const { lightPalette } = jest.requireActual('../theme/colors');
  const { radius } = jest.requireActual('../theme/radius');
  const { typography } = jest.requireActual('../theme/typography');
  const { spacing } = jest.requireActual('../theme/spacing');
  const { shadows } = jest.requireActual('../theme/shadows');
  return {
    useTheme: () => ({
      colors: lightPalette,
      radius,
      typography,
      spacing,
      shadows,
      mode: 'light',
      setMode: jest.fn(),
      isDark: false,
    }),
  };
});

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 40,
      username: 'buyer40',
      email: 'buyer40@farmket.test',
      first_name: 'Ananya',
      last_name: 'Deshmukh',
      user_type: 'buyer',
      is_verified: true,
    },
    logout: jest.fn(async () => undefined),
    logoutAll: jest.fn(async () => undefined),
    clearLocalSession: mockClearLocalSession,
    refreshProfile: jest.fn(async () => undefined),
  }),
}));

jest.mock('../context/CartContext', () => ({
  useCart: () => ({ itemCount: 0 }),
}));

jest.mock('../api/auth', () => ({
  changePasswordApi: jest.fn(async () => undefined),
  deleteAccountApi: jest.fn(),
  getDashboardStatsApi: jest.fn(async () => ({ total_orders: 1, pending_orders: 0 })),
}));

jest.mock('../api/notifications', () => ({
  fetchNotifications: jest.fn(async () => []),
}));

jest.mock('../components/navigation/TopBarActions', () => ({
  TopBarActions: () => null,
}));

jest.mock('../components/ui/NotificationsModal', () => ({
  NotificationsModal: () => null,
}));

describe('Mobile Self-Service Account Deletion Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('validates password + DELETE confirmation, handles active order conflict, and clears session on success', async () => {
    (deleteAccountApi as jest.Mock)
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { data: { detail: 'Cannot delete account while you have active orders.' } },
      })
      .mockResolvedValueOnce({
        detail: 'Account deleted.',
        user_id: 40,
        audit_log_id: 77,
      });

    const { getByText, getByPlaceholderText } = await render(<ProfileScreen />);

    await fireEvent.press(getByText('Delete account'));
    expect(getByText('Delete your account?')).toBeTruthy();

    await fireEvent.press(getByText('Permanently Delete Account'));
    expect(
      getByText('Enter your current password to confirm account deletion.')
    ).toBeTruthy();
    expect(deleteAccountApi).not.toHaveBeenCalled();

    await fireEvent.changeText(getByPlaceholderText('Enter current password'), 'Password123!');
    await fireEvent.changeText(getByPlaceholderText('DELETE'), 'DELETE');

    await fireEvent.press(getByText('Permanently Delete Account'));
    await waitFor(() => {
      expect(getByText('Cannot delete account while you have active orders.')).toBeTruthy();
      expect(mockClearLocalSession).not.toHaveBeenCalled();
    });

    await fireEvent.press(getByText('Permanently Delete Account'));
    await waitFor(() => {
      expect(deleteAccountApi).toHaveBeenCalledTimes(2);
      expect(mockClearLocalSession).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/(auth)/welcome');
    });
  });
});
