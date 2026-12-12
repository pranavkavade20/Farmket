import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'farmket_access_token';
const REFRESH_TOKEN_KEY = 'farmket_refresh_token';
const THEME_MODE_KEY = 'farmket_theme_mode';
const ONBOARDING_COMPLETED_KEY = 'farmket_onboarding_completed';
const PUSH_TOKEN_KEY = 'farmket_push_token';
const LOCALE_KEY = 'farmket_locale';

export type StoredThemeMode = 'system' | 'light' | 'dark';

const isWeb = Platform.OS === 'web';

export const storage = {
  async getToken(): Promise<string | null> {
    try {
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage.getItem(TOKEN_KEY);
        }
        return null;
      }
      return await SecureStore.getItemAsync(TOKEN_KEY);
    } catch (error) {
      console.error('Error getting token from storage:', error);
      return null;
    }
  },

  async setToken(token: string): Promise<void> {
    try {
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(TOKEN_KEY, token);
        }
        return;
      }
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } catch (error) {
      console.error('Error saving token to storage:', error);
    }
  },

  async getRefreshToken(): Promise<string | null> {
    try {
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage.getItem(REFRESH_TOKEN_KEY);
        }
        return null;
      }
      return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    } catch (error) {
      console.error('Error getting refresh token from storage:', error);
      return null;
    }
  },

  async setRefreshToken(token: string): Promise<void> {
    try {
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(REFRESH_TOKEN_KEY, token);
        }
        return;
      }
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
    } catch (error) {
      console.error('Error saving refresh token to storage:', error);
    }
  },

  async clearTokens(): Promise<void> {
    try {
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(TOKEN_KEY);
          window.localStorage.removeItem(REFRESH_TOKEN_KEY);
        }
        return;
      }
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    } catch (error) {
      console.error('Error clearing tokens from storage:', error);
    }
  },

  async getThemeMode(): Promise<StoredThemeMode | null> {
    try {
      let value: string | null = null;
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          value = window.localStorage.getItem(THEME_MODE_KEY);
        }
      } else {
        value = await SecureStore.getItemAsync(THEME_MODE_KEY);
      }
      if (value === 'system' || value === 'light' || value === 'dark') {
        return value;
      }
      return null;
    } catch {
      return null;
    }
  },

  async setThemeMode(mode: StoredThemeMode): Promise<void> {
    try {
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(THEME_MODE_KEY, mode);
        }
        return;
      }
      await SecureStore.setItemAsync(THEME_MODE_KEY, mode);
    } catch {
      // Ignore storage persistence errors
    }
  },

  async getOnboardingCompleted(): Promise<boolean> {
    try {
      let value: string | null = null;
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          value = window.localStorage.getItem(ONBOARDING_COMPLETED_KEY);
        }
      } else {
        value = await SecureStore.getItemAsync(ONBOARDING_COMPLETED_KEY);
      }
      return value === 'true';
    } catch {
      return false;
    }
  },

  async setOnboardingCompleted(completed: boolean): Promise<void> {
    try {
      const serialized = completed ? 'true' : 'false';
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          if (completed) {
            window.localStorage.setItem(ONBOARDING_COMPLETED_KEY, serialized);
          } else {
            window.localStorage.removeItem(ONBOARDING_COMPLETED_KEY);
          }
        }
        return;
      }
      if (completed) {
        await SecureStore.setItemAsync(ONBOARDING_COMPLETED_KEY, serialized);
      } else {
        await SecureStore.deleteItemAsync(ONBOARDING_COMPLETED_KEY);
      }
    } catch {
      // Ignore storage persistence errors
    }
  },

  async resetOnboarding(): Promise<void> {
    await this.setOnboardingCompleted(false);
  },

  async getPushToken(): Promise<string | null> {
    try {
      if (isWeb) {
        return null;
      }
      return await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async setPushToken(token: string): Promise<void> {
    try {
      if (isWeb) {
        return;
      }
      await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
    } catch {
      // Ignore storage persistence errors
    }
  },

  async clearPushToken(): Promise<void> {
    try {
      if (isWeb) {
        return;
      }
      await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
    } catch {
      // Ignore storage persistence errors
    }
  },

  async getLocale(): Promise<string | null> {
    try {
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage.getItem(LOCALE_KEY);
        }
        return null;
      }
      return await SecureStore.getItemAsync(LOCALE_KEY);
    } catch {
      return null;
    }
  },

  async setLocale(locale: string): Promise<void> {
    try {
      if (isWeb) {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(LOCALE_KEY, locale);
        }
        return;
      }
      await SecureStore.setItemAsync(LOCALE_KEY, locale);
    } catch {
      // Ignore storage persistence errors
    }
  },
};
