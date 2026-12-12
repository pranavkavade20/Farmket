import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import en from '../i18n/locales/en.json';
import hi from '../i18n/locales/hi.json';
import mr from '../i18n/locales/mr.json';
import { I18nProvider, normalizeLocale, translateKey, useI18n } from '../i18n/I18nContext';

const mockUpdateProfileApi = jest.fn(async (_patch?: { preferred_language: string }) => ({ id: 4, user_type: 'buyer', preferred_language: 'mr' }));
const mockRefreshProfile = jest.fn(async () => undefined);
const mockSetLocaleStorage = jest.fn(async (_loc: string) => undefined);
const mockGetLocaleStorage = jest.fn(async () => null);

jest.mock('../utils/storage', () => ({
  storage: {
    getLocale: () => mockGetLocaleStorage(),
    setLocale: (loc: string) => mockSetLocaleStorage(loc),
  },
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 4, username: 'buyer_lang', user_type: 'buyer', preferred_language: 'en' },
    refreshProfile: mockRefreshProfile,
  }),
}));

jest.mock('../api/auth', () => ({
  updateProfileApi: (patch: { preferred_language: string }) => mockUpdateProfileApi(patch),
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

const LocaleHarness = () => {
  const { locale, setLocale, t } = useI18n();
  return (
    <View>
      <Text testID="current-locale">{locale}</Text>
      <Text testID="nav-marketplace">{t('nav.marketplace')}</Text>
      <TouchableOpacity testID="btn-mr" onPress={() => void setLocale('mr')}>
        <Text>Marathi</Text>
      </TouchableOpacity>
    </View>
  );
};

describe('P7-LOC-01 Regional Localization (Mobile)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('maintains identical dictionary keys and fallback logic across en, hi, mr', () => {
    const enKeys = flattenKeys(en);
    expect(flattenKeys(hi)).toEqual(enKeys);
    expect(flattenKeys(mr)).toEqual(enKeys);
    expect(normalizeLocale('hi')).toBe('hi');
    expect(normalizeLocale('fr')).toBe('en');
    expect(translateKey('mr', 'missing.key', 'Safe Fallback')).toBe('Safe Fallback');
  });

  it('persists locale change to storage and syncs preferred_language to backend', async () => {
    const { getByTestId } = await render(
      <I18nProvider>
        <LocaleHarness />
      </I18nProvider>
    );

    expect(getByTestId('nav-marketplace').props.children).toBe('Marketplace');
    await fireEvent.press(getByTestId('btn-mr'));

    await waitFor(() => {
      expect(getByTestId('current-locale').props.children).toBe('mr');
      expect(getByTestId('nav-marketplace').props.children).toBe('बाजारपेठ');
      expect(mockSetLocaleStorage).toHaveBeenCalledWith('mr');
      expect(mockUpdateProfileApi).toHaveBeenCalledWith({ preferred_language: 'mr' });
      expect(mockRefreshProfile).toHaveBeenCalled();
    });
  });
});
