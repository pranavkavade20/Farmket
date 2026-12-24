import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { updateProfileApi } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import { storage } from '../utils/storage';
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';

export type SupportedLocale = 'en' | 'hi' | 'mr';
export type TranslationVars = Record<string, string | number>;

export const SUPPORTED_LOCALES: readonly {
  code: SupportedLocale;
  label: string;
  nativeLabel: string;
}[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
];

type TranslationDictionary = typeof en;

const DICTS: Record<SupportedLocale, TranslationDictionary> = { en, hi, mr };

export function normalizeLocale(value?: string | null): SupportedLocale {
  if (value === 'hi' || value === 'mr' || value === 'en') {
    return value;
  }
  return 'en';
}

export function getIntlLocale(locale?: SupportedLocale | string | null): string {
  const normalized = normalizeLocale(locale);
  if (normalized === 'hi') return 'hi-IN';
  if (normalized === 'mr') return 'mr-IN';
  return 'en-IN';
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

function interpolateTemplate(template: string, vars?: TranslationVars): string {
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, token)) {
      return String(vars[token]);
    }
    return match;
  });
}

function resolveWithPlural(
  dict: Record<string, unknown>,
  key: string,
  count?: number
): string | null {
  if (typeof count === 'number' && Number.isFinite(count)) {
    const suffix = Math.abs(count) === 1 ? '_one' : '_other';
    const pluralMatch = resolveKey(dict, `${key}${suffix}`);
    if (pluralMatch) return pluralMatch;
  }
  return resolveKey(dict, key);
}

export function translateKey(
  locale: SupportedLocale,
  key: string,
  varsOrFallback?: TranslationVars | string,
  explicitFallback?: string
): string {
  const vars = typeof varsOrFallback === 'object' && varsOrFallback !== null ? varsOrFallback : undefined;
  const fallback = typeof varsOrFallback === 'string' ? varsOrFallback : explicitFallback;
  const count = vars && typeof vars.count === 'number' ? vars.count : undefined;

  const direct = resolveWithPlural(DICTS[locale] as unknown as Record<string, unknown>, key, count);
  if (direct) return interpolateTemplate(direct, vars);

  const english = resolveWithPlural(DICTS.en as unknown as Record<string, unknown>, key, count);
  if (english) return interpolateTemplate(english, vars);

  return interpolateTemplate(fallback ?? key, vars);
}

export type TranslateFn = (
  key: string,
  varsOrFallback?: TranslationVars | string,
  fallback?: string
) => string;

interface I18nContextValue {
  locale: SupportedLocale;
  isLocaleReady: boolean;
  setLocale: (next: SupportedLocale, options?: { syncServer?: boolean }) => Promise<void>;
  t: TranslateFn;
  plural: (key: string, count: number, vars?: TranslationVars, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  isLocaleReady: true,
  setLocale: async () => undefined,
  t: (key, varsOrFallback, fallback) => translateKey('en', key, varsOrFallback, fallback),
  plural: (key, count, vars, fallback) => translateKey('en', key, { ...vars, count }, fallback),
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, refreshProfile } = useAuth();
  const currentUserId = user?.id ?? null;

  // Bind manual override to the active userId so logout / account switches
  // immediately clear stale overrides and honor the next user's preference.
  const [overrideState, setOverrideState] = useState<{
    userId: number | null;
    locale: SupportedLocale;
  } | null>(null);
  const [storedLocale, setStoredLocale] = useState<SupportedLocale>('en');
  const [isLocaleReady, setIsLocaleReady] = useState(false);

  useEffect(() => {
    let active = true;
    storage
      .getLocale()
      .then((saved: string | null) => {
        if (!active) return;
        if (saved) {
          setStoredLocale(normalizeLocale(saved));
        }
        setIsLocaleReady(true);
      })
      .catch(() => {
        if (active) {
          setIsLocaleReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const activeOverride =
    overrideState && overrideState.userId === currentUserId ? overrideState.locale : null;

  const locale: SupportedLocale =
    activeOverride ??
    (user?.preferred_language ? normalizeLocale(user.preferred_language) : storedLocale);

  // Guard write-back behind isLocaleReady so cold-start default 'en' never
  // overwrites a persisted Hindi or Marathi locale before storage hydrates.
  useEffect(() => {
    if (!isLocaleReady) return;
    void storage.setLocale(locale);
  }, [isLocaleReady, locale]);

  const setLocale = useCallback(
    async (next: SupportedLocale, options?: { syncServer?: boolean }) => {
      const normalized = normalizeLocale(next);
      setOverrideState({ userId: currentUserId, locale: normalized });
      setStoredLocale(normalized);
      setIsLocaleReady(true);
      await storage.setLocale(normalized);

      if (options?.syncServer !== false && user) {
        try {
          await updateProfileApi({ preferred_language: normalized });
          await refreshProfile();
        } catch {
          // Keep local preference active if network sync fails
        }
      }
    },
    [currentUserId, user, refreshProfile]
  );

  const t = useCallback<TranslateFn>(
    (key, varsOrFallback, fallback) => translateKey(locale, key, varsOrFallback, fallback),
    [locale]
  );

  const plural = useCallback(
    (key: string, count: number, vars?: TranslationVars, fallback?: string) =>
      translateKey(locale, key, { ...vars, count }, fallback),
    [locale]
  );

  const value = useMemo(
    () => ({ locale, isLocaleReady, setLocale, t, plural }),
    [locale, isLocaleReady, setLocale, t, plural]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);
