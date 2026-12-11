import React, { useEffect } from 'react';
import { Text } from 'react-native';
import { act, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { storage } from '../utils/storage';

jest.mock('../utils/storage', () => ({
  storage: {
    getToken: jest.fn(async () => null),
    setToken: jest.fn(async () => undefined),
    setRefreshToken: jest.fn(async () => undefined),
    setOnboardingCompleted: jest.fn(async () => undefined),
    clearTokens: jest.fn(async () => undefined),
    clearPushToken: jest.fn(async () => undefined),
  },
}));

jest.mock('../api/auth', () => ({
  getCurrentUserApi: jest.fn(),
  logoutApi: jest.fn(async () => undefined),
}));

jest.mock('../api/client', () => ({
  subscribeMobileAuthInvalidated: jest.fn(() => jest.fn()),
}));

jest.mock('../services/pushNotifications', () => ({
  unregisterDevicePushTokenAsync: jest.fn(async () => undefined),
}));

type AuthValue = ReturnType<typeof useAuth>;

function AuthHarness({ onReady }: { onReady: (auth: AuthValue) => void }) {
  const auth = useAuth();
  useEffect(() => {
    onReady(auth);
  }, [auth, onReady]);
  return <Text testID="auth-status">{auth.authStatus}</Text>;
}

async function renderWithAuth(onReady: (auth: AuthValue) => void) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <AuthHarness onReady={onReady} />
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe('Mobile AuthContext Role Boundaries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects Admin login sessions on Mobile and clears stored tokens', async () => {
    let latestAuth: AuthValue | null = null;
    const { getByTestId } = await renderWithAuth((auth) => {
      latestAuth = auth;
    });
    await waitFor(() => {
      expect(getByTestId('auth-status').props.children).toBe('unauthenticated');
    });

    await act(async () => {
      await expect(
        latestAuth!.login('acc', 'ref', {
          id: 1,
          email: 'admin@farmket.test',
          first_name: 'Admin',
          last_name: 'User',
          user_type: 'admin' as unknown as 'buyer',
        })
      ).rejects.toThrow(/Buyer and Farmer accounts only/i);
    });

    expect(storage.clearTokens).toHaveBeenCalled();
    expect(latestAuth!.user).toBeNull();
  });

  it('accepts Buyer sessions on Mobile cleanly', async () => {
    const buyerUser = {
      id: 22,
      email: 'buyer@farmket.test',
      first_name: 'Ananya',
      last_name: 'Deshmukh',
      user_type: 'buyer' as const,
    };
    const { getCurrentUserApi } = jest.requireMock('../api/auth') as {
      getCurrentUserApi: jest.Mock;
    };
    getCurrentUserApi.mockResolvedValueOnce(buyerUser);
    (storage.getToken as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('acc');

    let latestAuth: AuthValue | null = null;
    const { getByTestId } = await renderWithAuth((auth) => {
      latestAuth = auth;
    });
    await waitFor(() => {
      expect(getByTestId('auth-status').props.children).toBe('unauthenticated');
    });

    await act(async () => {
      await latestAuth!.login('acc', 'ref', buyerUser);
    });

    await waitFor(() => {
      expect(getByTestId('auth-status').props.children).toBe('authenticated');
      expect(latestAuth!.user?.user_type).toBe('buyer');
    });
  });
});
