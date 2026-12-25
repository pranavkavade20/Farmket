import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';
import mr from '@/i18n/locales/mr.json';
import { configureStore } from '@reduxjs/toolkit';
import {
  I18nProvider,
  ensureLocaleLoaded,
  getActiveLocale,
  getIntlLocale,
  normalizeLocale,
  setActiveLocale,
  translateActive,
  translateKey,
  useI18n,
} from '@/i18n/I18nContext';
import cartReducer, {
  addToCartThunk,
  refreshCartThunk,
  removeItemThunk,
  updateQuantityThunk,
} from '@/features/buyer/store/cartSlice';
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
} from '@/i18n/labels';
import { formatCurrencyINR, formatDate, formatNumber, formatRelativeTime } from '@/lib/utils/format';
import { PublicNavbar } from '@/components/common/PublicNavbar';
import Privacy from '@/pages/Privacy';
import Terms from '@/pages/Terms';
import Login from '@/features/auth/pages/Login';
import { SocialProofSection } from '@/components/sections/SocialProofSection';
import { PopularCategories } from '@/components/sections/PopularCategories';
import { WeeklyBestSelling } from '@/components/sections/WeeklyBestSelling';
import { SuccessStoriesSection } from '@/components/sections/SuccessStoriesSection';
import { FeaturesBentoSection } from '@/components/sections/FeaturesBentoSection';
import { AboutHero } from '@/components/about/AboutHero';
import { FarmerStory } from '@/components/about/FarmerStory';
import { BuyerStory } from '@/components/about/BuyerStory';
import { MarketplaceFlow } from '@/components/about/MarketplaceFlow';
import { AISection } from '@/components/about/AISection';
import { FutureVision } from '@/components/about/FutureVision';
import { AuthSocialShowcase } from '@/features/auth/components/AuthSocialShowcase';
import { AuthRegisterShowcase } from '@/features/auth/components/AuthRegisterShowcase';
import { FarmerBuyerStoryStage } from '@/components/stageshow';
import { SORT_OPTIONS, RADIUS_OPTIONS } from '@/features/products/utils/marketplaceQuery';
import { ProductPurchasePanel } from '@/features/products/components/ProductPurchasePanel';
import { DemandMeter } from '@/features/products/components/DemandMeter';
import { HarvestCountdown } from '@/features/products/components/HarvestCountdown';
import { CartSummaryPanel } from '@/features/buyer/components/CartSummaryPanel';
import { checkoutSchema, PAYMENT_OPTIONS, TRUST_BADGES } from '@/features/buyer/schemas/cartSchemas';
import { createReservationRequestSchema } from '@/features/crops/schemas/cropSchemas';
import {
  CropStageBadge,
  DataTable,
  OrderStatusBadge,
  QualityBadge,
  RoleBadge,
  StatusBadge,
} from '@/components/ui';
import {
  formatRelativeHoursOrDays,
  getOrderSteps,
  getPaymentMethodLabel as getOrderPaymentMethodLabel,
  getPaymentStatusMeta,
} from '@/features/orders/utils/orderHelpers';
import type { Product } from '@/types';

const mockUpdateProfile = vi.fn();
const mockUpdateUser = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
const mockOrderService = {
  getCart: vi.fn(),
  addToCart: vi.fn(),
  removeCartItem: vi.fn(),
  updateCartItem: vi.fn(),
};

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    info: vi.fn(),
  },
}));

vi.mock('@/features/orders/services/orderService', () => ({
  orderService: {
    getCart: () => mockOrderService.getCart(),
    addToCart: (...args: unknown[]) => mockOrderService.addToCart(...args),
    removeCartItem: (...args: unknown[]) => mockOrderService.removeCartItem(...args),
    updateCartItem: (...args: unknown[]) => mockOrderService.updateCartItem(...args),
  },
}));

let mockAuthUser: {
  id: number;
  username: string;
  email: string;
  user_type: 'buyer' | 'farmer';
  preferred_language?: 'en' | 'hi' | 'mr';
} | null = {
  id: 50,
  username: 'buyer_demo',
  email: 'buyer@farmket.test',
  user_type: 'buyer',
  preferred_language: 'en',
};

vi.mock('@/context', () => ({
  useTheme: () => ({ mode: 'system', setMode: vi.fn(), isDark: false, toggle: vi.fn() }),
}));

vi.mock('@/features/buyer', () => ({
  useCart: () => ({ itemCount: 0 }),
}));

vi.mock('@/features/crops/cropsApi', () => ({
  useGetReservationsQuery: () => ({ data: [] }),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockAuthUser, updateUser: mockUpdateUser, logout: vi.fn() }),
  authService: {
    updateProfile: (...args: unknown[]) => mockUpdateProfile(...args),
  },
}));

vi.mock('@/components/common/NotificationCenter', () => ({
  default: () => <div data-testid="notif-center" />,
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

const ContextHarness = () => {
  const { locale, setLocale, t, plural } = useI18n();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="plural-one">{plural('common.itemCount', 1)}</span>
      <span data-testid="plural-many">{plural('common.itemCount', 4)}</span>
      <span data-testid="stage">{getCropStageLabel(t, 'NEAR_HARVEST')}</span>
      <button type="button" onClick={() => void setLocale('hi')}>
        Switch HI
      </button>
    </div>
  );
};

describe('P7-LOC-01 Regional Localization (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    if (!globalThis.IntersectionObserver) {
      globalThis.IntersectionObserver = class IntersectionObserver {
        readonly root = null;
        readonly rootMargin = '';
        readonly scrollMargin = '';
        readonly thresholds = [];
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
      };
    }
    mockAuthUser = {
      id: 50,
      username: 'buyer_demo',
      email: 'buyer@farmket.test',
      user_type: 'buyer',
      preferred_language: 'en',
    };
  });

  it('maintains identical key parity, non-empty strings, and placeholder parity across en, hi, and mr', () => {
    const enMap = flattenEntries(en);
    const hiMap = flattenEntries(hi);
    const mrMap = flattenEntries(mr);

    const enKeys = Object.keys(enMap).sort();
    expect(Object.keys(hiMap).sort()).toEqual(enKeys);
    expect(Object.keys(mrMap).sort()).toEqual(enKeys);

    for (const key of enKeys) {
      expect(enMap[key].trim().length, `en:${key}`).toBeGreaterThan(0);
      expect(hiMap[key].trim().length, `hi:${key}`).toBeGreaterThan(0);
      expect(mrMap[key].trim().length, `mr:${key}`).toBeGreaterThan(0);
      expect(extractPlaceholders(hiMap[key]), `hi placeholders:${key}`).toEqual(
        extractPlaceholders(enMap[key])
      );
      expect(extractPlaceholders(mrMap[key]), `mr placeholders:${key}`).toEqual(
        extractPlaceholders(enMap[key])
      );
    }

    expect(normalizeLocale('mr')).toBe('mr');
    expect(normalizeLocale('invalid')).toBe('en');
    expect(getIntlLocale('hi')).toBe('hi-IN');
    expect(getIntlLocale('mr')).toBe('mr-IN');
    expect(getIntlLocale('xx')).toBe('en-IN');
  });

  it('supports interpolation, pluralization, and safe English fallback', async () => {
    await Promise.all([ensureLocaleLoaded('hi'), ensureLocaleLoaded('mr')]);
    expect(translateKey('en', 'common.itemCount', { count: 1 })).toBe('1 item');
    expect(translateKey('en', 'common.itemCount', { count: 5 })).toBe('5 items');
    expect(translateKey('hi', 'common.itemCount', { count: 3 })).toBe('3 आइटम');
    expect(translateKey('mr', 'common.itemCount', { count: 2 })).toBe('2 आयटम');
    expect(translateKey('hi', 'non.existent.key', 'Fallback')).toBe('Fallback');
    expect(
      translateKey('mr', 'non.existent.key', { name: 'Tomato' }, 'Missing {name}')
    ).toBe('Missing Tomato');
  });

  it('maps canonical backend enums and units without altering unknown values', async () => {
    await ensureLocaleLoaded('mr');
    const tMr = (k: string, v?: Record<string, string | number> | string, f?: string) =>
      translateKey('mr', k, v, f);

    expect(getCropStageLabel(tMr, 'PLANTED')).toBe('लागवड झाली');
    expect(getOrderStatusLabel(tMr, 'delivered')).toBe('वितरित');
    expect(getPaymentStatusLabel(tMr, 'cod_pending')).toBe('COD प्रलंबित');
    expect(getPaymentMethodLabel(tMr, 'cod')).toBe('कॅश ऑन डिलिव्हरी (COD)');
    expect(getRefundStatusLabel(tMr, 'failed')).toBe('परतावा अयशस्वी');
    expect(getReservationStatusLabel(tMr, 'CONFIRMED')).toBe('निश्चित');
    expect(getVerificationStatusLabel(tMr, 'verified')).toBe('सत्यापित');
    expect(getRoleLabel(tMr, 'farmer')).toBe('शेतकरी');
    expect(getUnitLabel(tMr, 'kg')).toBe('किलो');
    expect(getGradeLabel(tMr, 'Grade A')).toBe('दर्जा A');
    expect(getOrderStatusLabel(tMr, 'custom_state')).toBe('custom_state');
  });

  it('formats INR currency, numbers, and dates with Latin digits across Indian locales', () => {
    expect(formatCurrencyINR(125000, { locale: 'en' })).toBe('₹1,25,000');
    expect(formatCurrencyINR(125000, { locale: 'hi' })).toBe('₹1,25,000');
    expect(formatCurrencyINR(125000, { locale: 'mr' })).toBe('₹1,25,000');
    expect(formatNumber(1234.5, 2)).toBe('1,234.5');
    expect(formatDate('2026-08-15', undefined, 'mr')).toContain('2026');
    expect(formatDate('invalid', undefined, 'hi')).toBe('—');
  });

  it('switches UI labels live across English, Hindi, and Marathi and persists to profile', async () => {
    const user = userEvent.setup();
    mockUpdateProfile.mockResolvedValue({ ...mockAuthUser, preferred_language: 'hi' });

    render(
      <MemoryRouter>
        <I18nProvider>
          <PublicNavbar />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Marketplace')).toBeInTheDocument();

    const menuTrigger = screen.getByRole('button', { name: 'User navigation menu' });
    await user.click(menuTrigger);

    const select = await screen.findByLabelText('Language');
    await user.selectOptions(select, 'hi');

    await waitFor(() => {
      expect(screen.getByText('बाज़ार')).toBeInTheDocument();
      expect(window.localStorage.getItem('farmket.locale')).toBe('hi');
      expect(mockUpdateProfile).toHaveBeenCalledWith({ preferred_language: 'hi' });
    });

    await user.selectOptions(select, 'mr');
    await waitFor(() => {
      expect(screen.getByText('बाजारपेठ')).toBeInTheDocument();
    });
  });

  it('clears manual override when switching to a different authenticated user', async () => {
    const user = userEvent.setup();
    mockUpdateProfile.mockResolvedValue({ ...mockAuthUser, preferred_language: 'hi' });

    const { rerender } = render(
      <I18nProvider>
        <ContextHarness />
      </I18nProvider>
    );

    expect(screen.getByTestId('locale')).toHaveTextContent('en');
    expect(screen.getByTestId('plural-one')).toHaveTextContent('1 item');
    expect(screen.getByTestId('plural-many')).toHaveTextContent('4 items');

    await user.click(screen.getByRole('button', { name: 'Switch HI' }));
    await waitFor(() => {
      expect(screen.getByTestId('locale')).toHaveTextContent('hi');
      expect(screen.getByTestId('stage')).toHaveTextContent('कटाई के करीब');
    });

    // Simulate logout + login as a different user whose server preference is Marathi
    mockAuthUser = {
      id: 99,
      username: 'farmer_mr',
      email: 'farmer_mr@farmket.test',
      user_type: 'farmer',
      preferred_language: 'mr',
    };
    rerender(
      <I18nProvider>
        <ContextHarness />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('locale')).toHaveTextContent('mr');
      expect(screen.getByTestId('stage')).toHaveTextContent('कापणीजवळ');
    });
  });

  it('renders guest LanguageSwitcher in PublicNavbar and persists locally without API sync', async () => {
    const user = userEvent.setup();
    mockAuthUser = null;

    render(
      <MemoryRouter>
        <I18nProvider>
          <PublicNavbar />
        </I18nProvider>
      </MemoryRouter>
    );

    const select = await screen.findByLabelText('Language');
    await user.selectOptions(select, 'hi');

    await waitFor(() => {
      expect(screen.getByText('बाज़ार')).toBeInTheDocument();
      expect(window.localStorage.getItem('farmket.locale')).toBe('hi');
      expect(mockUpdateProfile).not.toHaveBeenCalled();
    });

    await user.selectOptions(select, 'mr');
    await waitFor(() => {
      expect(screen.getByText('बाजारपेठ')).toBeInTheDocument();
      expect(window.localStorage.getItem('farmket.locale')).toBe('mr');
    });
  });

  it('localizes relative time labels across en, hi, and mr', () => {
    const now = new Date();
    const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const tFor = (loc: 'en' | 'hi' | 'mr') => (k: string, v?: Record<string, string | number> | string, f?: string) =>
      translateKey(loc, k, v, f);

    expect(formatRelativeTime(now, { locale: 'en', t: tFor('en') })).toBe('Just now');
    expect(formatRelativeTime(now, { locale: 'hi', t: tFor('hi') })).toBe('अभी-अभी');
    expect(formatRelativeTime(now, { locale: 'mr', t: tFor('mr') })).toBe('आत्ताच');
    expect(formatRelativeTime(fiveMinAgo, { locale: 'en', t: tFor('en') })).toBe('5m ago');
    expect(formatRelativeTime(fiveMinAgo, { locale: 'hi', t: tFor('hi') })).toBe('5 मि. पहले');
    expect(formatRelativeTime(fiveMinAgo, { locale: 'mr', t: tFor('mr') })).toBe('5 मि. पूर्वी');
    expect(formatRelativeTime(twoHoursAgo, { locale: 'mr', t: tFor('mr') })).toBe('2 ता. पूर्वी');
  });

  it('translates Privacy, Terms, and Login validation errors cleanly in Hindi and Marathi', async () => {
    const user = userEvent.setup();
    mockAuthUser = null;
    window.localStorage.setItem('farmket.locale', 'mr');

    const { unmount } = render(
      <MemoryRouter>
        <I18nProvider>
          <Privacy />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(await screen.findByRole('heading', { name: 'गोपनीयता धोरण' })).toBeInTheDocument();
    unmount();

    const termsRender = render(
      <MemoryRouter>
        <I18nProvider>
          <Terms />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(await screen.findByRole('heading', { name: 'सेवा अटी' })).toBeInTheDocument();
    termsRender.unmount();

    window.localStorage.setItem('farmket.locale', 'hi');
    render(
      <MemoryRouter>
        <I18nProvider>
          <PublicNavbar />
          <Login />
        </I18nProvider>
      </MemoryRouter>
    );

    const submitBtn = screen.getByRole('button', { name: hi.auth.signInBtn });
    await user.click(submitBtn);
    expect(await screen.findByText(hi.validation.emailRequired)).toBeInTheDocument();
  });

  it('translates Home sections including All Produce tab, About sections, ui-mocks, and Auth showcases', async () => {
    mockAuthUser = null;
    window.localStorage.setItem('farmket.locale', 'mr');

    const { unmount } = render(
      <MemoryRouter>
        <I18nProvider>
          <SocialProofSection />
          <PopularCategories categories={[]} />
          <WeeklyBestSelling
            products={[]}
            onAddToCart={vi.fn()}
            activeTab="All Produce"
            setActiveTab={vi.fn()}
          />
          <FeaturesBentoSection />
          <SuccessStoriesSection />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(mr.home.proofHeading)).toBeInTheDocument();
    expect(screen.getByText(mr.home.categoriesHeading)).toBeInTheDocument();
    expect(screen.getByText(mr.home.categoriesEmptyTitle)).toBeInTheDocument();
    expect(screen.getByText(mr.home.featuredHeading)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: mr.home.allProduceTab })).toBeInTheDocument();
    expect(screen.getByText(mr.home.featuresHeading)).toBeInTheDocument();
    expect(screen.getByText(mr.stageshow.cropTileTitle)).toBeInTheDocument();
    expect(screen.getAllByText(mr.stageshow.pricingLead).length).toBeGreaterThan(0);
    expect(screen.getByText(mr.stageshow.chatTileTitle)).toBeInTheDocument();
    expect(screen.getByText(mr.stageshow.fulfillTileTitle)).toBeInTheDocument();
    expect(screen.getByText(mr.stageshow.salesTileTitle)).toBeInTheDocument();
    expect(screen.getByText(mr.home.howHeading)).toBeInTheDocument();
    unmount();

    const storyRender = render(
      <MemoryRouter>
        <I18nProvider>
          <FarmerBuyerStoryStage />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('region', { name: mr.stageshow.storyRegionAria })).toBeInTheDocument();
    expect(screen.getByText(mr.stageshow.lotTitle)).toBeInTheDocument();
    expect(screen.getByText(mr.stageshow.hubNetwork)).toBeInTheDocument();
    expect(screen.getByText(mr.stageshow.orderAvailable)).toBeInTheDocument();
    storyRender.unmount();

    window.localStorage.setItem('farmket.locale', 'hi');
    const aboutRender = render(
      <MemoryRouter>
        <I18nProvider>
          <AboutHero />
          <FarmerStory />
          <BuyerStory />
          <MarketplaceFlow />
          <AISection />
          <FutureVision />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(hi.about.heroBadge)).toBeInTheDocument();
    expect(screen.getByText(hi.about.farmerExpBadge)).toBeInTheDocument();
    expect(screen.getByText(hi.about.buyerTitle)).toBeInTheDocument();
    expect(screen.getByText(hi.about.flowTitle)).toBeInTheDocument();
    expect(screen.getByText(hi.about.aiTitle)).toBeInTheDocument();
    expect(screen.getByText(hi.about.futureTitle)).toBeInTheDocument();
    expect(screen.getAllByText(hi.about.mockIllustrativePreview).length).toBeGreaterThan(0);
    expect(screen.getByText(hi.about.mockHarvestReadiness)).toBeInTheDocument();
    expect(screen.getByText(hi.about.mockMatchesTitle)).toBeInTheDocument();
    aboutRender.unmount();

    const showcaseRender = render(
      <MemoryRouter>
        <I18nProvider>
          <AuthSocialShowcase />
          <AuthRegisterShowcase selectedRole="farmer" />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(hi.authShowcase.loginBadge)).toBeInTheDocument();
    expect(screen.getByText(hi.authShowcase.harvestReadyBadge)).toBeInTheDocument();
    expect(screen.getByText(hi.authShowcase.farmerBadge)).toBeInTheDocument();
    expect(screen.getByText(hi.authShowcase.prebookingOpen)).toBeInTheDocument();
    showcaseRender.unmount();
  });

  it('localizes Stage 2 marketplace metadata, product purchase panel, cart summary, and Zod keys while preserving English wire values', () => {
    // Wire values remain canonical English while labelKeys exist in all dictionaries
    expect(SORT_OPTIONS.map((o) => o.value)).toContain('price');
    expect(SORT_OPTIONS.map((o) => o.value)).toContain('-created_at');
    expect(RADIUS_OPTIONS.map((o) => o.value)).toContain(25);
    expect(PAYMENT_OPTIONS.map((o) => o.id)).toEqual(['cod', 'upi', 'online']);
    expect(TRUST_BADGES.length).toBeGreaterThan(0);

    // Zod schemas emit translation keys rather than hardcoded English strings
    const badCheckout = checkoutSchema.safeParse({
      delivery_address: 'short',
      payment_method: 'cod',
      notes: '',
    });
    expect(badCheckout.success).toBe(false);
    if (!badCheckout.success) {
      expect(badCheckout.error.issues[0].message).toBe('checkout.addressMinError');
      expect(translateKey('hi', badCheckout.error.issues[0].message)).toBe(hi.checkout.addressMinError);
      expect(translateKey('mr', badCheckout.error.issues[0].message)).toBe(mr.checkout.addressMinError);
    }

    const badReserve = createReservationRequestSchema(10, 'kg').safeParse({ quantity: '25' });
    expect(badReserve.success).toBe(false);
    if (!badReserve.success) {
      expect(badReserve.error.issues[0].message).toBe('crops.reservationRangeError');
      expect(
        translateKey('hi', badReserve.error.issues[0].message, { max: 10, unit: 'किलो' })
      ).toContain('10');
    }

    // ProductPurchasePanel, DemandMeter, HarvestCountdown render cleanly in Marathi
    mockAuthUser = {
      id: 51,
      username: 'buyer_mr',
      email: 'buyer_mr@farmket.test',
      user_type: 'buyer',
      preferred_language: 'mr',
    };
    window.localStorage.setItem('farmket.locale', 'mr');
    const mockProduct = {
      id: 77,
      slug: 'nashik-grapes',
      name: 'Nashik Grapes',
      description: 'Fresh vineyard harvest',
      category: 1,
      category_name: 'Fruits',
      price: '125000',
      unit: 'kg',
      stock_quantity: 50,
      minimum_order: 1,
      in_stock: true,
      is_available: true,
      is_organic: true,
      is_prebookable: true,
      is_prebook_cutoff_reached: false,
      market_state: 'READY_FOR_PREBOOKING',
      farmer: 10,
      farmer_name: 'Sahyadri Farm',
      images: [],
      reviews: [],
      crop_stage: 'NEAR_HARVEST',
      progress_percentage: 82,
      active_crop_growth_id: 5,
      available_quantity: 20,
      reserved_quantity: 12,
      reservation_count: 15,
      harvest_countdown: 5,
      expected_harvest_date: '2026-12-30',
      prebook_cutoff_days: 2,
      prebook_closes_on: '2026-12-28',
    } as unknown as Product;

    const { unmount } = render(
      <MemoryRouter>
        <I18nProvider>
          <ProductPurchasePanel
            product={mockProduct}
            growthDetails={null}
            user={{
              id: 50,
              username: 'buyer_demo',
              email: 'buyer@farmket.test',
              user_type: 'buyer',
              preferred_language: 'mr',
            } as never}
            formattedPrice={formatCurrencyINR(125000, { locale: 'mr' })}
            avgRating="4.8"
            reviewsCount={2}
            quantity={1}
            onDecreaseQuantity={vi.fn()}
            onIncreaseQuantity={vi.fn()}
            isFollowing={false}
            onAddToCart={vi.fn()}
            onOpenReservation={vi.fn()}
            onOpenWaitlist={vi.fn()}
            onToggleFollow={vi.fn()}
            onMessageFarmer={vi.fn()}
            onNavigateLogin={vi.fn()}
          />
          <DemandMeter reservationCount={15} />
          <HarvestCountdown days={5} />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('₹1,25,000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr.product.reserveHarvest })).toBeInTheDocument();
    expect(screen.getAllByText(mr.product.demandMedium).length).toBeGreaterThan(0);
    expect(screen.getAllByText('काढणीला 5 दिवस').length).toBeGreaterThan(0);
    unmount();

    // CartSummaryPanel renders cleanly in Hindi with en-IN INR grouping
    mockAuthUser = {
      id: 52,
      username: 'buyer_hi',
      email: 'buyer_hi@farmket.test',
      user_type: 'buyer',
      preferred_language: 'hi',
    };
    window.localStorage.setItem('farmket.locale', 'hi');
    render(
      <MemoryRouter>
        <I18nProvider>
          <CartSummaryPanel
            items={[
              {
                id: 1,
                product: 77,
                quantity: 1,
                subtotal: '125000',
                is_prebooking: false,
                product_details: mockProduct,
              } as never,
            ]}
            summary={{
              totalAmount: 125000,
              totalUnits: 1,
              itemCount: 1,
              regularCount: 1,
              prebookingCount: 0,
              hasPrebooking: false,
              hasRegular: true,
              isMixedBasket: false,
            }}
            step="cart"
            paymentMethod="cod"
            isAddressReady={false}
            isPlacing={false}
            hasOutOfStockItem={false}
            checkoutFormId="checkout-form"
            onProceedToCheckout={vi.fn()}
          />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(hi.cart.orderBreakdown)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hi.cart.proceedToCheckout })).toBeInTheDocument();
    expect(screen.getAllByText('₹1,25,000').length).toBeGreaterThan(0);
  });

  it('localizes Redux cartSlice thunk toasts and error fallbacks across language switches', async () => {
    setActiveLocale(null);
    document.documentElement.lang = 'en';
    const store = configureStore({ reducer: { cart: cartReducer } });
    const sampleProduct = {
      id: 77,
      name: 'Organic Tomatoes',
    } as Product;

    mockOrderService.addToCart.mockResolvedValue({ id: 1 });
    mockOrderService.getCart.mockResolvedValue({ id: 1, items: [], total_price: '0' });
    mockOrderService.removeCartItem.mockResolvedValue(undefined);

    // Default English
    await store.dispatch(addToCartThunk({ product: sampleProduct, quantity: 2 }));
    expect(mockToastSuccess).toHaveBeenLastCalledWith('2 x Organic Tomatoes added to cart!');

    // Switch to Hindi and verify next toast reflects Hindi immediately
    setActiveLocale('hi');
    expect(getActiveLocale()).toBe('hi');
    expect(translateActive('cart.itemRemovedToast')).toBe(hi.cart.itemRemovedToast);
    await store.dispatch(addToCartThunk({ product: sampleProduct, quantity: 1 }));
    expect(mockToastSuccess).toHaveBeenLastCalledWith(
      hi.cart.addedToCartToast.replace('{prefix}', '').replace('{name}', 'Organic Tomatoes')
    );

    mockOrderService.addToCart.mockRejectedValueOnce({});
    await store.dispatch(addToCartThunk({ product: sampleProduct, quantity: 1 }));
    expect(mockToastError).toHaveBeenLastCalledWith(hi.cart.addToCartFailToast);

    mockOrderService.updateCartItem.mockRejectedValueOnce({});
    await store.dispatch(updateQuantityThunk({ itemId: 1, quantity: 5 }));
    expect(mockToastError).toHaveBeenLastCalledWith(hi.cart.updateQtyFailToast);

    // Switch to Marathi via document.documentElement.lang fallback (no active override)
    setActiveLocale(null);
    document.documentElement.lang = 'mr';
    expect(getActiveLocale()).toBe('mr');
    await store.dispatch(removeItemThunk(1));
    expect(mockToastSuccess).toHaveBeenLastCalledWith(mr.cart.itemRemovedToast);

    mockOrderService.removeCartItem.mockRejectedValueOnce({});
    await store.dispatch(removeItemThunk(1));
    expect(mockToastError).toHaveBeenLastCalledWith(mr.cart.removeFailToast);

    mockOrderService.getCart.mockRejectedValueOnce({});
    await store.dispatch(refreshCartThunk());
    expect(store.getState().cart.error).toBe(mr.cart.refreshFailFallback);

    // Reset global test state cleanly
    setActiveLocale(null);
    document.documentElement.lang = 'en';
  });

  it('localizes shared Badge components, orderHelpers, and DataTable pagination across en, hi, and mr', () => {
    setActiveLocale(null);
    document.documentElement.lang = 'en';

    // Non-React orderHelpers respect setActiveLocale bridge & optional t param
    expect(getOrderPaymentMethodLabel('upi')).toBe('UPI Payment');
    expect(getPaymentStatusMeta('cod_pending', 'cod').label).toBe('COD Pending Collection');
    expect(formatRelativeHoursOrDays(new Date().toISOString())).toBe('Just now');

    setActiveLocale('hi');
    expect(getOrderPaymentMethodLabel('cod')).toBe(hi.payments.methodCod);
    expect(getPaymentStatusMeta('pending_payment', 'online').label).toBe(
      hi.payments.meta.pendingPaymentLabel
    );
    expect(getOrderSteps()[0].label).toBe(hi.orders.step.pendingLabel);
    expect(formatRelativeHoursOrDays(new Date(Date.now() - 2 * 3600_000).toISOString())).toBe(
      hi.orders.hoursAgo.replace('{count}', '2')
    );

    const tMr = (k: string, v?: Record<string, string | number> | string, f?: string) =>
      translateKey('mr', k, v, f);
    expect(getPaymentStatusMeta('failed', 'online', tMr).label).toBe(mr.payments.meta.failedLabel);
    expect(getOrderPaymentMethodLabel('upi', tMr)).toBe(mr.payments.methodUpiFull);

    // Render shared Badge primitives & DataTable pagination in Marathi
    mockAuthUser = {
      id: 53,
      username: 'buyer_mr_badges',
      email: 'buyer_mr_badges@farmket.test',
      user_type: 'buyer',
      preferred_language: 'mr',
    };
    window.localStorage.setItem('farmket.locale', 'mr');
    render(
      <MemoryRouter>
        <I18nProvider>
          <StatusBadge status="in-review" />
          <OrderStatusBadge status="processing" />
          <CropStageBadge stage="NEAR_HARVEST" />
          <QualityBadge isOrganic />
          <RoleBadge role="admin" />
          <DataTable
            columns={[{ key: 'id', header: 'ID', render: (r) => <span>{r.id}</span> }]}
            data={[{ id: '1' }]}
            pagination={{
              currentPage: 1,
              totalPages: 2,
              totalCount: 15,
              pageSize: 10,
              onPageChange: vi.fn(),
            }}
          />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(mr.badges.inReview)).toBeInTheDocument();
    expect(screen.getByText(mr.badges.inProgress)).toBeInTheDocument();
    expect(screen.getByText(mr.crops.nearHarvest)).toBeInTheDocument();
    expect(screen.getByText(mr.marketplace.organic)).toBeInTheDocument();
    expect(screen.getByText(mr.roles.admin)).toBeInTheDocument();
    expect(screen.getByText('15 पैकी 1 ते 10 परिणाम दिसत आहेत')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr.common.previous })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr.common.next })).toBeInTheDocument();

    setActiveLocale(null);
    document.documentElement.lang = 'en';
  });
});
