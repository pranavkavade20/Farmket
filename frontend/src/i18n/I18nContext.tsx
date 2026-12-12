/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService, useAuth } from '@/features/auth';
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';

export type SupportedLocale = 'en' | 'hi' | 'mr';

export const SUPPORTED_LOCALES: ReadonlyArray<{
  code: SupportedLocale;
  label: string;
  nativeLabel: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
];

type TranslationDictionary = typeof en;

const DICTS: Record<SupportedLocale, TranslationDictionary> = { en, hi, mr };
const STORAGE_KEY = 'farmket.locale';

export function normalizeLocale(value?: string | null): SupportedLocale {
  if (value === 'hi' || value === 'mr' || value === 'en') {
    return value;
  }
  return 'en';
}

function resolveKey(dict: Record<string, unknown>, key: string): string | null {
  const parts = key.split('.');
  let current: unknown = dict;
  for (const part of parts) {
    if (!current || typeof current !== 'object' || !(part in current)) {
      return null;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string' && current.length > 0 ? current : null;
}

export function translateKey(locale: SupportedLocale, key: string, fallback?: string): string {
  const direct = resolveKey(DICTS[locale] as unknown as Record<string, unknown>, key);
  if (direct) return direct;
  const english = resolveKey(DICTS.en as unknown as Record<string, unknown>, key);
  if (english) return english;
  return fallback ?? key;
}

interface I18nContextValue {
  locale: SupportedLocale;
  setLocale: (next: SupportedLocale, options?: { syncServer?: boolean }) => Promise<void>;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: async () => undefined,
  t: (key: string, fallback?: string) => translateKey('en', key, fallback),
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateUser } = useAuth();
  const [localOverride, setLocalOverride] = useState<SupportedLocale | null>(null);
  const [storedLocale] = useState<SupportedLocale>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
      return normalizeLocale(saved);
    } catch {
      return 'en';
    }
  });

  const locale: SupportedLocale =
    localOverride ??
    (user?.preferred_language ? normalizeLocale(user.preferred_language) : storedLocale);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors
    }
  }, [locale]);

  const setLocale = useCallback(
    async (next: SupportedLocale, options?: { syncServer?: boolean }) => {
      const normalized = normalizeLocale(next);
      setLocalOverride(normalized);
      try {
        window.localStorage.setItem(STORAGE_KEY, normalized);
      } catch {
        // Ignore storage errors
      }
      if (options?.syncServer !== false && user) {
        try {
          const updated = await authService.updateProfile({ preferred_language: normalized });
          updateUser(updated);
        } catch {
          // Keep local preference active even if profile sync fails temporarily
        }
      }
    },
    [user, updateUser]
  );

  const t = useCallback(
    (key: string, fallback?: string) => translateKey(locale, key, fallback),
    [locale]
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);
