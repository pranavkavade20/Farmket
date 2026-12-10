import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { storage } from '../utils/storage';
import { getCurrentUserApi, logoutApi, User } from '../api/auth';
import { subscribeMobileAuthInvalidated } from '../api/client';
import { resolveMediaUrl } from '../api/config';
import { unregisterDevicePushTokenAsync } from '../services/pushNotifications';
import { useQueryClient } from '@tanstack/react-query';

export { User };

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';

interface AuthContextType {
  user: User | null;
  authStatus: AuthStatus;
  isLoading: boolean;
  login: (access: string, refresh: string, initialUser?: User) => Promise<User | null>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  clearLocalSession: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('initializing');
  const queryClient = useQueryClient();

  const loadUser = useCallback(
    async (fallbackUser?: User): Promise<User | null> => {
      try {
        const token = await storage.getToken();
        if (token) {
          let userData: User;
          try {
            userData = await getCurrentUserApi();
          } catch (fetchErr: any) {
            if (
              fetchErr?.response?.status !== 401 &&
              fetchErr?.response?.status !== 403 &&
              fallbackUser
            ) {
              userData = fallbackUser;
            } else {
              throw fetchErr;
            }
          }
          const role = (userData.user_type as string)?.toLowerCase();
          if (role !== 'buyer' && role !== 'farmer') {
            await storage.clearTokens();
            queryClient.clear();
            setUser(null);
            setAuthStatus('unauthenticated');
            throw new Error(
              'Farmket Mobile supports Buyer and Farmer accounts only. Please use the Farmket web console for Admin access.'
            );
          }
          if (userData.profile_picture) {
            userData.profile_picture =
              resolveMediaUrl(userData.profile_picture) || userData.profile_picture;
          }
          setUser(userData);
          setAuthStatus('authenticated');
          return userData;
        } else {
          setUser(null);
          setAuthStatus('unauthenticated');
          return null;
        }
      } catch (error: any) {
        if (error?.message?.includes('Farmket Mobile supports Buyer and Farmer')) {
          throw error;
        }
        if (error?.response?.status === 401 || error?.response?.status === 403) {
          await storage.clearTokens();
          setUser(null);
          setAuthStatus('unauthenticated');
        } else if (fallbackUser) {
          const fallbackRole = (fallbackUser.user_type as string)?.toLowerCase();
          if (fallbackRole === 'buyer' || fallbackRole === 'farmer') {
            setUser(fallbackUser);
            setAuthStatus('authenticated');
            return fallbackUser;
          }
        } else {
          setUser(null);
          setAuthStatus('unauthenticated');
        }
        console.log('[Auth] Load user notice:', error?.message || error);
        return null;
      }
    },
    [queryClient]
  );

  useEffect(() => {
    let isCancelled = false;
    Promise.resolve().then(() => {
      if (!isCancelled) {
        loadUser().catch(() => {});
      }
    });
    const unsubscribeInvalidated = subscribeMobileAuthInvalidated(() => {
      if (isCancelled) return;
      storage.clearPushToken().catch(() => {});
      queryClient.clear();
      setUser(null);
      setAuthStatus('unauthenticated');
    });
    return () => {
      isCancelled = true;
      unsubscribeInvalidated();
    };
  }, [loadUser, queryClient]);

  const login = async (
    access: string,
    refresh: string,
    initialUser?: User
  ): Promise<User | null> => {
    if (initialUser) {
      const initialRole = (initialUser.user_type as string)?.toLowerCase();
      if (initialRole !== 'buyer' && initialRole !== 'farmer') {
        await storage.clearTokens();
        queryClient.clear();
        setUser(null);
        setAuthStatus('unauthenticated');
        throw new Error(
          'Farmket Mobile supports Buyer and Farmer accounts only. Please use the Farmket web console for Admin access.'
        );
      }
      const normalized = {
        ...initialUser,
        profile_picture: initialUser.profile_picture
          ? resolveMediaUrl(initialUser.profile_picture) || initialUser.profile_picture
          : initialUser.profile_picture,
      };
      setUser(normalized);
      setAuthStatus('authenticated');
    }
    await storage.setToken(access);
    await storage.setRefreshToken(refresh);
    await storage.setOnboardingCompleted(true);
    return loadUser(initialUser);
  };

  const clearLocalSession = useCallback(async () => {
    await storage.clearPushToken();
    await storage.clearTokens();
    queryClient.clear();
    setUser(null);
    setAuthStatus('unauthenticated');
  }, [queryClient]);

  const logout = async () => {
    const [refreshToken, pushToken] = await Promise.all([
      storage.getRefreshToken(),
      storage.getPushToken(),
    ]);
    await unregisterDevicePushTokenAsync();
    await logoutApi(refreshToken, pushToken);
    await clearLocalSession();
  };

  const logoutAll = async () => {
    const { logoutAllApi } = await import('../api/auth');
    try {
      await logoutAllApi();
    } catch {
      // Proceed with local logout
    }
    await clearLocalSession();
  };

  const refreshProfile = async () => {
    await loadUser();
  };

  const isLoading = authStatus === 'initializing';

  return (
    <AuthContext.Provider
      value={{
        user,
        authStatus,
        isLoading,
        login,
        logout,
        logoutAll,
        clearLocalSession,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}


export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
