/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService, useAuth } from '@/features/auth';
import en from './locales/en.json';

export type SupportedLocale = 'en' | 'hi' | 'mr';
export type TranslationVars = Record<string, string | number>;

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

// Keep English synchronous for zero-flash fallback; lazy-load Hindi/Marathi chunks on demand.
const loadedDicts: Partial<Record<SupportedLocale, TranslationDictionary>> = { en };
const pendingLoads: Partial<Record<SupportedLocale, Promise<TranslationDictionary>>> = {};

export function ensureLocaleLoaded(locale: SupportedLocale): Promise<TranslationDictionary> {
  const normalized = normalizeLocale(locale);
  const existing = loadedDicts[normalized];
  if (existing) return Promise.resolve(existing);

  const inFlight = pendingLoads[normalized];
  if (inFlight) return inFlight;

  const loader =
    normalized === 'hi'
      ? import('./locales/hi.json').then((mod) => mod.default as TranslationDictionary)
      : import('./locales/mr.json').then((mod) => mod.default as TranslationDictionary);

  const tracked = loader
    .then((dict) => {
      loadedDicts[normalized] = dict;
      delete pendingLoads[normalized];
      return dict;
    })
    .catch((err) => {
      delete pendingLoads[normalized];
      throw err;
    });

  pendingLoads[normalized] = tracked;
  return tracked;
}

const STORAGE_KEY = 'farmket.locale';
let activeLocale: SupportedLocale | null = null;

export function normalizeLocale(value?: string | null): SupportedLocale {
  if (value === 'hi' || value === 'mr' || value === 'en') {
    return value;
  }
  return 'en';
}

export function getActiveLocale(): SupportedLocale {
  if (activeLocale) return activeLocale;
  if (typeof document !== 'undefined' && document.documentElement.lang) {
    const htmlLang = document.documentElement.lang.trim();
    if (htmlLang === 'hi' || htmlLang === 'mr' || htmlLang === 'en') {
      return htmlLang;
    }
  }
  try {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    return normalizeLocale(saved);
  } catch {
    return 'en';
  }
}

export function setActiveLocale(next: SupportedLocale | null): void {
  activeLocale = next ? normalizeLocale(next) : null;
}

export function translateActive(
  key: string,
  varsOrFallback?: TranslationVars | string,
  fallback?: string
): string {
  return translateKey(getActiveLocale(), key, varsOrFallback, fallback);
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

  const targetDict = loadedDicts[locale];
  const direct = targetDict
    ? resolveWithPlural(targetDict as unknown as Record<string, unknown>, key, count)
    : null;
  if (direct) return interpolateTemplate(direct, vars);

  const english = resolveWithPlural(en as unknown as Record<string, unknown>, key, count);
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
  setLocale: (next: SupportedLocale, options?: { syncServer?: boolean }) => Promise<void>;
  t: TranslateFn;
  plural: (key: string, count: number, vars?: TranslationVars, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: async () => undefined,
  t: (key, varsOrFallback, fallback) => translateKey('en', key, varsOrFallback, fallback),
  plural: (key, count, vars, fallback) => translateKey('en', key, { ...vars, count }, fallback),
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateUser } = useAuth();
  const currentUserId = user?.id ?? null;

  // Bind manual override to the active userId so logout / account switches
  // immediately clear stale overrides and honor the next user's preference.
  const [overrideState, setOverrideState] = useState<{
    userId: number | null;
    locale: SupportedLocale;
  } | null>(null);

  const [storedLocale, setStoredLocale] = useState<SupportedLocale>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
      return normalizeLocale(saved);
    } catch {
      return 'en';
    }
  });
  const [dictVersion, setDictVersion] = useState(0);

  const activeOverride =
    overrideState && overrideState.userId === currentUserId ? overrideState.locale : null;

  const locale: SupportedLocale =
    activeOverride ??
    (user?.preferred_language ? normalizeLocale(user.preferred_language) : storedLocale);

  useEffect(() => {
    let active = true;
    setActiveLocale(locale);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors
    }
    if (!loadedDicts[locale]) {
      ensureLocaleLoaded(locale)
        .then(() => {
          if (active) setDictVersion((v) => v + 1);
        })
        .catch(() => {
          // Keep safe English fallback active if dynamic locale chunk fails to load
        });
    }
    return () => {
      active = false;
      setActiveLocale(null);
    };
  }, [locale]);

  const setLocale = useCallback(
    async (next: SupportedLocale, options?: { syncServer?: boolean }) => {
      const normalized = normalizeLocale(next);
      // Preload dictionary before switching active locale to prevent untranslated flash
      if (!loadedDicts[normalized]) {
        try {
          await ensureLocaleLoaded(normalized);
        } catch {
          // Fall back safely to English if chunk load fails
        }
      }
      setActiveLocale(normalized);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = normalized;
      }
      setOverrideState({ userId: currentUserId, locale: normalized });
      setStoredLocale(normalized);
      setDictVersion((v) => v + 1);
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
    [currentUserId, user, updateUser]
  );

  const t = useCallback<TranslateFn>(
    (key, varsOrFallback, fallback) => translateKey(locale, key, varsOrFallback, fallback),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, dictVersion]
  );

  const plural = useCallback(
    (key: string, count: number, vars?: TranslationVars, fallback?: string) =>
      translateKey(locale, key, { ...vars, count }, fallback),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, dictVersion]
  );

  const value = useMemo(() => ({ locale, setLocale, t, plural }), [locale, setLocale, t, plural]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);
