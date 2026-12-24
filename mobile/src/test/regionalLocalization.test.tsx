import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import en from '../i18n/locales/en.json';
import hi from '../i18n/locales/hi.json';
import mr from '../i18n/locales/mr.json';
import {
  I18nProvider,
  getIntlLocale,
  normalizeLocale,
  translateKey,
  useI18n,
} from '../i18n/I18nContext';
import {
  getCropStageLabel,
  getGradeLabel,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  getRefundStatusLabel,
  getReservationStatusLabel,
  getRoleLabel,
  getUnitLabel,
  getVerificationStatusLabel,
} from '../i18n/labels';
import { formatCurrency, formatDate, formatTime } from '../utils/format';
import { AuthGateModal } from '../components/auth/AuthGateModal';
import { AppProductCard, FarmketQuantitySelector, FarmketTrustBadges } from '../components/ui';
import { FilterModal } from '../components/marketplace/FilterModal';
import { OrderCard } from '../components/ui/OrderCard';
import { getPaymentStatusMeta, type Order } from '../api/orders';
import type { Product } from '../api/products';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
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

const mockUpdateProfileApi = jest.fn(async (_patch?: { preferred_language: string }) => ({
  id: 4,
  user_type: 'buyer',
  preferred_language: 'mr',
}));
const mockRefreshProfile = jest.fn(async () => undefined);
const mockSetLocaleStorage = jest.fn(async (_loc: string) => undefined);
const mockGetLocaleStorage = jest.fn<Promise<string | null>, []>(async () => null);

let mockUser: {
  id: number;
  username: string;
  user_type: 'buyer' | 'farmer';
  preferred_language?: 'en' | 'hi' | 'mr';
} | null = {
  id: 4,
  username: 'buyer_lang',
  user_type: 'buyer',
  preferred_language: 'en',
};

jest.mock('../utils/storage', () => ({
  storage: {
    getLocale: () => mockGetLocaleStorage(),
    setLocale: (loc: string) => mockSetLocaleStorage(loc),
  },
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    refreshProfile: mockRefreshProfile,
  }),
}));

jest.mock('../api/auth', () => ({
  updateProfileApi: (patch: { preferred_language: string }) => mockUpdateProfileApi(patch),
}));

function flattenEntries(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') {
      Object.assign(entries, flattenEntries(v as Record<string, unknown>, next));
    } else if (typeof v === 'string') {
      entries[next] = v;
    }
  }
  return entries;
}

function extractPlaceholders(value: string): string[] {
  const matches = value.match(/\{([a-zA-Z0-9_]+)\}/g) ?? [];
  return [...matches].sort();
}

const LocaleHarness = () => {
  const { locale, isLocaleReady, setLocale, t, plural } = useI18n();
  return (
    <View>
      <Text testID="locale-ready">{String(isLocaleReady)}</Text>
      <Text testID="current-locale">{locale}</Text>
      <Text testID="nav-marketplace">{t('nav.marketplace')}</Text>
      <Text testID="plural-one">{plural('common.itemCount', 1)}</Text>
      <Text testID="plural-many">{plural('common.itemCount', 3)}</Text>
      <Text testID="stage-label">{getCropStageLabel(t, 'PLANTED')}</Text>
      <TouchableOpacity testID="btn-mr" onPress={() => void setLocale('mr')}>
        <Text>Marathi</Text>
      </TouchableOpacity>
    </View>
  );
};

describe('P7-LOC-01 Regional Localization (Mobile)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = {
      id: 4,
      username: 'buyer_lang',
      user_type: 'buyer',
      preferred_language: 'en',
    };
  });

  it('maintains identical dictionary keys, non-empty values, and placeholder parity across en, hi, mr', () => {
    const enMap = flattenEntries(en);
    const hiMap = flattenEntries(hi);
    const mrMap = flattenEntries(mr);

    const enKeys = Object.keys(enMap).sort();
    expect(Object.keys(hiMap).sort()).toEqual(enKeys);
    expect(Object.keys(mrMap).sort()).toEqual(enKeys);

    for (const key of enKeys) {
      expect(enMap[key].trim().length).toBeGreaterThan(0);
      expect(hiMap[key].trim().length).toBeGreaterThan(0);
      expect(mrMap[key].trim().length).toBeGreaterThan(0);
      expect(extractPlaceholders(hiMap[key])).toEqual(extractPlaceholders(enMap[key]));
      expect(extractPlaceholders(mrMap[key])).toEqual(extractPlaceholders(enMap[key]));
    }

    expect(normalizeLocale('hi')).toBe('hi');
    expect(normalizeLocale('fr')).toBe('en');
    expect(getIntlLocale('hi')).toBe('hi-IN');
    expect(getIntlLocale('mr')).toBe('mr-IN');
    expect(getIntlLocale('xx')).toBe('en-IN');
  });

  it('supports interpolation, pluralization, fallback, and enum label mapping', () => {
    expect(translateKey('en', 'common.itemCount', { count: 1 })).toBe('1 item');
    expect(translateKey('en', 'common.itemCount', { count: 6 })).toBe('6 items');
    expect(translateKey('hi', 'common.itemCount', { count: 2 })).toBe('2 आइटम');
    expect(translateKey('mr', 'common.itemCount', { count: 4 })).toBe('4 आयटम');
    expect(translateKey('mr', 'missing.key', 'Safe Fallback')).toBe('Safe Fallback');
    expect(
      translateKey('hi', 'missing.key', { name: 'Onion' }, 'Fallback {name}')
    ).toBe('Fallback Onion');

    const tHi = (k: string, v?: Record<string, string | number> | string, f?: string) =>
      translateKey('hi', k, v, f);

    expect(getCropStageLabel(tHi, 'HARVESTED')).toBe('कटाई पूर्ण');
    expect(getOrderStatusLabel(tHi, 'shipped')).toBe('भेजा गया');
    expect(getPaymentStatusLabel(tHi, 'paid')).toBe('भुगतान पूर्ण');
    expect(getPaymentMethodLabel(tHi, 'online')).toBe('ऑनलाइन भुगतान');
    expect(getRefundStatusLabel(tHi, 'processed')).toBe('रिफंड संसाधित');
    expect(getReservationStatusLabel(tHi, 'COMPLETED')).toBe('पूर्ण');
    expect(getVerificationStatusLabel(tHi, 'pending')).toBe('सत्यापन लंबित');
    expect(getRoleLabel(tHi, 'buyer')).toBe('खरीदार');
    expect(getUnitLabel(tHi, 'dozen')).toBe('दर्जन');
    expect(getGradeLabel(tHi, 'B')).toBe('ग्रेड B');
    expect(getUnitLabel(tHi, 'crate')).toBe('crate');
  });

  it('formats INR currency, date, and time across Indian locales with Latin numerals', () => {
    expect(formatCurrency(125000)).toBe('₹1,25,000');
    expect(formatCurrency(50000)).toBe('₹50,000');
    expect(formatDate('2026-08-15', 'mr')).toContain('2026');
    expect(formatTime('2026-08-15T10:30:00Z', 'hi').length).toBeGreaterThan(0);
    expect(formatDate('bad-date', 'en')).toBe('—');
  });

  it('persists locale change to storage, syncs backend, and clears override on account switch', async () => {
    const { getByTestId, rerender } = await render(
      <I18nProvider>
        <LocaleHarness />
      </I18nProvider>
    );

    expect(getByTestId('nav-marketplace').props.children).toBe('Marketplace');
    expect(getByTestId('plural-one').props.children).toBe('1 item');
    expect(getByTestId('plural-many').props.children).toBe('3 items');
    await fireEvent.press(getByTestId('btn-mr'));

    await waitFor(() => {
      expect(getByTestId('current-locale').props.children).toBe('mr');
      expect(getByTestId('nav-marketplace').props.children).toBe('बाजारपेठ');
      expect(getByTestId('stage-label').props.children).toBe('लागवड झाली');
      expect(mockSetLocaleStorage).toHaveBeenCalledWith('mr');
      expect(mockUpdateProfileApi).toHaveBeenCalledWith({ preferred_language: 'mr' });
      expect(mockRefreshProfile).toHaveBeenCalled();
    });

    // Switch to a different user whose server preference is Hindi
    mockUser = {
      id: 22,
      username: 'farmer_hi',
      user_type: 'farmer',
      preferred_language: 'hi',
    };
    await rerender(
      <I18nProvider>
        <LocaleHarness />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(getByTestId('current-locale').props.children).toBe('hi');
      expect(getByTestId('nav-marketplace').props.children).toBe('बाज़ार');
      expect(getByTestId('stage-label').props.children).toBe('बुवाई हुई');
    });
  });

  it('hydrates saved guest locale on cold start without overwriting storage with default English', async () => {
    mockUser = null;
    let resolveStorage!: (value: string | null) => void;
    mockGetLocaleStorage.mockImplementationOnce(
      () =>
        new Promise<string | null>((resolve) => {
          resolveStorage = resolve;
        })
    );

    const { getByTestId } = await render(
      <I18nProvider>
        <LocaleHarness />
      </I18nProvider>
    );

    expect(getByTestId('locale-ready').props.children).toBe('false');
    expect(mockSetLocaleStorage).not.toHaveBeenCalled();

    resolveStorage('hi');

    await waitFor(() => {
      expect(getByTestId('locale-ready').props.children).toBe('true');
      expect(getByTestId('current-locale').props.children).toBe('hi');
      expect(getByTestId('nav-marketplace').props.children).toBe('बाज़ार');
    });

    expect(mockSetLocaleStorage).not.toHaveBeenCalledWith('en');
    expect(mockSetLocaleStorage).toHaveBeenCalledWith('hi');
  });

  it('renders AuthGateModal labels in the active localized language', async () => {
    mockUser = null;
    mockGetLocaleStorage.mockResolvedValueOnce('mr');

    const { getByText } = await render(
      <I18nProvider>
        <AuthGateModal visible onClose={jest.fn()} />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(getByText(mr.auth.gateDefaultTitle)).toBeTruthy();
      expect(getByText(mr.auth.signInBtn)).toBeTruthy();
      expect(getByText(mr.auth.createAccountBtn)).toBeTruthy();
    });
  });

  it('localizes Stage 2 Mobile AppProductCard, TrustBadges, QuantitySelector, and FilterModal while preserving English sort values', async () => {
    mockUser = null;
    mockGetLocaleStorage.mockResolvedValueOnce('mr');

    const sampleProduct = {
      id: 11,
      slug: 'fresh-okra',
      name: 'Fresh Okra',
      price: '125000',
      unit: 'kg',
      farmer_name: 'Deccan Farm',
      in_stock: true,
      is_available: true,
      is_organic: true,
      is_saved: false,
      stock_quantity: 20,
      minimum_order: 1,
      market_state: 'AVAILABLE_NOW',
      images: [],
    } as unknown as Product;

    const onSelectSort = jest.fn();
    const onClose = jest.fn();
    const { getByText, getByLabelText } = await render(
      <I18nProvider>
        <AppProductCard
          product={sampleProduct}
          onPress={jest.fn()}
          onToggleFavorite={jest.fn()}
        />
        <FarmketTrustBadges isOrganic />
        <FarmketQuantitySelector quantity={2} min={1} max={10} unit="kg" onChange={jest.fn()} />
        <FilterModal
          visible
          onClose={onClose}
          categories={[]}
          selectedCategory=""
          onSelectCategory={jest.fn()}
          organicOnly={false}
          onToggleOrganic={jest.fn()}
          sortBy="-created_at"
          onSelectSort={onSelectSort}
          onClearFilters={jest.fn()}
          activeFilterCount={0}
        />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(getByText('₹1,25,000')).toBeTruthy();
      expect(getByLabelText(mr.marketplace.saveAria.replace('{name}', 'Fresh Okra'))).toBeTruthy();
      expect(getByLabelText(mr.common.decreaseQtyAria)).toBeTruthy();
      expect(getByText(mr.marketplace.organicOnly)).toBeTruthy();
    });

    await fireEvent.press(getByText(mr.marketplace.sortPriceLow));
    expect(onSelectSort).toHaveBeenCalledWith('price');
    await fireEvent.press(getByText(mr.marketplace.applyFilters));
    expect(onClose).toHaveBeenCalled();
  });

  it('localizes Mobile getPaymentStatusMeta and OrderCard with backward-compatible English defaults', async () => {
    // Backward-compatible without t
    expect(getPaymentStatusMeta('cod_pending', 'cod').label).toBe('COD Pending Collection');
    // Localized with explicit t
    const tHi = (k: string, v?: Record<string, string | number> | string, f?: string) =>
      translateKey('hi', k, v, f);
    expect(getPaymentStatusMeta('failed', 'online', tHi).label).toBe(hi.payments.meta.failedLabel);

    mockUser = null;
    mockGetLocaleStorage.mockResolvedValueOnce('hi');
    const order = {
      id: 42,
      order_number: 'ORD-0042',
      status: 'shipped',
      payment_method: 'online',
      payment_status: 'paid',
      total_amount: '125000',
      created_at: '2026-12-01T10:00:00Z',
      buyer_details: { id: 1, full_name: 'Asha Deshmukh' },
      items: [{ id: 1, product: 1, product_name: 'Onions', quantity: 2, status: 'shipped', subtotal: '125000' }],
      refunds: [{ id: 9, order: 42, amount: '500', status: 'failed', created_at: '2026-12-02T10:00:00Z', updated_at: '2026-12-02T10:00:00Z' }],
    } as unknown as Order;

    const { getByText, getByLabelText } = await render(
      <I18nProvider>
        <OrderCard order={order} isFarmerView onPress={jest.fn()} />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(getByLabelText('ऑर्डर ORD-0042')).toBeTruthy();
      expect(getByText('ऑर्डर #ORD-0042')).toBeTruthy();
      expect(getByText('₹1,25,000')).toBeTruthy();
      expect(getByText(hi.orders.shipped)).toBeTruthy();
      expect(getByText(hi.payments.meta.paidLabel)).toBeTruthy();
      expect(getByText(hi.refunds.badgeFailed)).toBeTruthy();
      expect(getByText('1 उपज आइटम')).toBeTruthy();
    });
  });
});
