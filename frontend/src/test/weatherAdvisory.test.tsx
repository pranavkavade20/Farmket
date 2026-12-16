import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import cropsReducer from '@/features/crops/cropsSlice';
import { WeatherAdvisoryPanel } from '@/features/crops/components/WeatherAdvisoryPanel';
import FarmerCropDashboard from '@/features/crops/pages/FarmerCropDashboard';
import { I18nProvider } from '@/i18n/I18nContext';
import type { CropGrowth, CropWeatherAdvisoryResponse } from '@/types/crops';

const mockUseWeatherQuery = vi.fn();
const mockTriggerRefresh = vi.fn();
const mockRefetch = vi.fn();

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 10, user_type: 'farmer', username: 'farmer_ramesh', preferred_language: 'en' },
    updateUser: vi.fn(),
  }),
  authService: { updateProfile: vi.fn() },
}));

vi.mock('@/features/crops/cropsApi', async () => {
  const actual = await vi.importActual<typeof import('@/features/crops/cropsApi')>(
    '@/features/crops/cropsApi'
  );
  return {
    ...actual,
    useGetCropsQuery: () => ({
      data: [
        {
          id: 101,
          farmer: 10,
          farmer_name: 'farmer_ramesh',
          crop_name: 'Kolhapur Tomatoes',
          product: 1,
          product_details: { name: 'Kolhapur Tomatoes', unit: 'kg', images: [] },
          sowing_date: '2026-11-01',
          expected_harvest_date: '2026-12-25',
          actual_harvest_date: null,
          expected_quantity: '100',
          available_quantity: '80',
          stage: 'GROWING',
          progress: 50,
          organic: true,
          notes: '',
          created_at: '2026-11-01T00:00:00Z',
          last_updated: '2026-11-01T00:00:00Z',
          stage_history: [],
          reservations: [],
          followers_count: 2,
          is_followed: false,
        } satisfies CropGrowth,
        {
          id: 102,
          farmer: 10,
          farmer_name: 'farmer_ramesh',
          crop_name: 'Organic Spinach',
          product: 2,
          product_details: { name: 'Organic Spinach', unit: 'unit', images: [] },
          sowing_date: '2026-11-10',
          expected_harvest_date: '2026-12-28',
          actual_harvest_date: null,
          expected_quantity: '60',
          available_quantity: '60',
          stage: 'PLANTED',
          progress: 25,
          organic: false,
          notes: '',
          created_at: '2026-11-10T00:00:00Z',
          last_updated: '2026-11-10T00:00:00Z',
          stage_history: [],
          reservations: [],
          followers_count: 0,
          is_followed: false,
        } satisfies CropGrowth,
      ],
      isLoading: false,
      error: undefined,
      refetch: vi.fn(),
    }),
    useGetCropPlanningSummaryQuery: () => ({ data: undefined }),
    useGetReservationsQuery: () => ({ data: [], isLoading: false }),
    useGetCropDetailsQuery: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
    useGetCropWeatherAdvisoryQuery: (...args: unknown[]) => mockUseWeatherQuery(...args),
    useLazyGetCropWeatherAdvisoryQuery: () => [mockTriggerRefresh, { isFetching: false }],
  };
});

const sampleWeatherResponse: CropWeatherAdvisoryResponse = {
  status: 'ok',
  provider: 'openweather',
  configured: true,
  location_available: true,
  crop: {
    id: 101,
    name: 'Kolhapur Tomatoes',
    stage: 'GROWING',
    expected_harvest_date: '2026-12-25',
  },
  location: {
    label: 'Kolhapur, Maharashtra',
    timezone_offset_seconds: 19800,
  },
  retrieved_at: '2026-12-16T04:30:00Z',
  forecast_updated_at: '2026-12-16T04:30:00Z',
  current: {
    observed_at: '2026-12-16T04:25:00Z',
    temperature_c: 29.4,
    feels_like_c: 31.0,
    temp_min_c: 27.0,
    temp_max_c: 31.0,
    humidity_pct: 64,
    wind_speed_ms: 4.2,
    wind_speed_kmh: 15.1,
    rain_1h_mm: 1.2,
    rain_3h_mm: null,
    cloudiness_pct: 40,
    condition: 'Rain',
    description: 'Light rain',
    icon: '10d',
  },
  forecast: [
    {
      date: '2026-12-16',
      temp_min_c: 20.0,
      temp_max_c: 30.0,
      condition: 'Rain',
      description: 'Light rain',
      icon: '10d',
      rain_probability_pct: 75,
      rain_volume_mm: 4.2,
      humidity_avg_pct: 68,
      wind_speed_max_ms: 5.0,
      wind_speed_max_kmh: 18.0,
      slots_count: 4,
    },
    {
      date: '2026-12-17',
      temp_min_c: 19.0,
      temp_max_c: 29.0,
      condition: 'Clouds',
      description: 'Scattered clouds',
      icon: '03d',
      rain_probability_pct: 20,
      rain_volume_mm: null,
      humidity_avg_pct: 58,
      wind_speed_max_ms: 3.4,
      wind_speed_max_kmh: 12.2,
      slots_count: 8,
    },
    {
      date: '2026-12-18',
      temp_min_c: 18.0,
      temp_max_c: 28.0,
      condition: 'Clear',
      description: 'Clear sky',
      icon: '01d',
      rain_probability_pct: 5,
      rain_volume_mm: null,
      humidity_avg_pct: 52,
      wind_speed_max_ms: 2.8,
      wind_speed_max_kmh: 10.1,
      slots_count: 8,
    },
    {
      date: '2026-12-19',
      temp_min_c: 19.0,
      temp_max_c: 31.0,
      condition: 'Clear',
      description: 'Clear sky',
      icon: '01d',
      rain_probability_pct: 0,
      rain_volume_mm: null,
      humidity_avg_pct: 48,
      wind_speed_max_ms: 3.1,
      wind_speed_max_kmh: 11.2,
      slots_count: 8,
    },
    {
      date: '2026-12-20',
      temp_min_c: 20.0,
      temp_max_c: 32.0,
      condition: 'Clouds',
      description: 'Few clouds',
      icon: '02d',
      rain_probability_pct: 15,
      rain_volume_mm: null,
      humidity_avg_pct: 55,
      wind_speed_max_ms: 4.0,
      wind_speed_max_kmh: 14.4,
      slots_count: 6,
    },
  ],
  advisories: [
    {
      advisory_type: 'rain_expected',
      severity: 'medium',
      title: 'Rain expected in upcoming forecast',
      description: 'Rainfall is expected (up to 75% chance). Check field drainage.',
      relevant_window: '2026-12-16 15:00 local',
      source: 'farmket_advisory_engine',
      generated_at: '2026-12-16T04:30:00Z',
      is_alert: true,
    },
  ],
  cache: {
    current_hit: false,
    forecast_hit: false,
    current_ttl_seconds: 1800,
    forecast_ttl_seconds: 10800,
    is_stale: false,
    stale_reason: null,
    source_label: 'live_api',
  },
  disclaimer: 'General informational advisory only — not an official IMD warning.',
  message: null,
};

function renderWithProviders(ui: React.ReactElement) {
  const store = configureStore({
    reducer: { crops: cropsReducer },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <I18nProvider>{ui}</I18nProvider>
      </MemoryRouter>
    </Provider>
  );
}

describe('P7-WTH-01 Farmer Weather & Crop Advisory (Web)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTriggerRefresh.mockResolvedValue({});
  });

  it('renders current weather, 5-day forecast, advisories, and triggers manual refresh', async () => {
    const user = userEvent.setup();
    mockUseWeatherQuery.mockReturnValue({
      data: sampleWeatherResponse,
      error: undefined,
      isLoading: false,
      isFetching: false,
      refetch: mockRefetch,
    });

    renderWithProviders(<WeatherAdvisoryPanel cropId={101} />);

    expect(screen.getByText('Farm Weather & Crop Advisory')).toBeInTheDocument();
    expect(screen.getByText('Kolhapur, Maharashtra')).toBeInTheDocument();
    expect(screen.getByText('29°C')).toBeInTheDocument();
    expect(screen.getByText('64%')).toBeInTheDocument();
    expect(screen.getByText('15.1 km/h')).toBeInTheDocument();
    expect(screen.getByText('1.2 mm/1h')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('4.2 mm')).toBeInTheDocument();
    expect(screen.getByText('Rain Expected')).toBeInTheDocument();
    expect(screen.getByText(/Check field drainage/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Refresh/i }));
    expect(mockTriggerRefresh).toHaveBeenCalledWith({ cropId: 101, refresh: true });
  });

  it('renders loading, not-configured, location-unavailable, calm, stale, and error states cleanly', () => {
    // Loading skeleton
    mockUseWeatherQuery.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isFetching: true,
      refetch: mockRefetch,
    });
    const { rerender } = renderWithProviders(<WeatherAdvisoryPanel cropId={101} />);
    expect(screen.getByLabelText('Loading farm weather')).toBeInTheDocument();

    // Not configured (503 structured payload)
    mockUseWeatherQuery.mockReturnValue({
      data: undefined,
      error: {
        status: 503,
        data: { ...sampleWeatherResponse, status: 'not_configured', configured: false, current: null, forecast: [], advisories: [] },
      },
      isLoading: false,
      isFetching: false,
      refetch: mockRefetch,
    });
    rerender(
      <MemoryRouter>
        <I18nProvider>
          <WeatherAdvisoryPanel cropId={101} />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(screen.getByText('Weather advisory not configured')).toBeInTheDocument();

    // Location unavailable
    mockUseWeatherQuery.mockReturnValue({
      data: { ...sampleWeatherResponse, status: 'location_unavailable', location_available: false, current: null, forecast: [], advisories: [] },
      error: undefined,
      isLoading: false,
      isFetching: false,
      refetch: mockRefetch,
    });
    rerender(
      <MemoryRouter>
        <I18nProvider>
          <WeatherAdvisoryPanel cropId={101} />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(screen.getByText('Farm location unavailable')).toBeInTheDocument();

    // Stale + no_significant_alert calm state
    mockUseWeatherQuery.mockReturnValue({
      data: {
        ...sampleWeatherResponse,
        status: 'stale',
        cache: { ...sampleWeatherResponse.cache, is_stale: true },
        advisories: [
          {
            advisory_type: 'no_significant_alert',
            severity: 'info',
            title: 'No significant weather alert',
            description: 'Forecast within normal thresholds.',
            relevant_window: '2026-12-16 – 2026-12-20 local',
            source: 'farmket_advisory_engine',
            generated_at: '2026-12-16T04:30:00Z',
            is_alert: false,
          },
        ],
      },
      error: undefined,
      isLoading: false,
      isFetching: false,
      refetch: mockRefetch,
    });
    rerender(
      <MemoryRouter>
        <I18nProvider>
          <WeatherAdvisoryPanel cropId={101} />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(screen.getByText('Showing cached weather data')).toBeInTheDocument();
    expect(screen.getByText('No significant weather alert')).toBeInTheDocument();

    // Provider error
    mockUseWeatherQuery.mockReturnValue({
      data: undefined,
      error: { status: 503, data: { ...sampleWeatherResponse, status: 'provider_unavailable' } },
      isLoading: false,
      isFetching: false,
      refetch: mockRefetch,
    });
    rerender(
      <MemoryRouter>
        <I18nProvider>
          <WeatherAdvisoryPanel cropId={101} />
        </I18nProvider>
      </MemoryRouter>
    );
    expect(screen.getByText('Weather temporarily unavailable')).toBeInTheDocument();
  });

  it('fetches weather once for the dashboard instead of per crop card', () => {
    mockUseWeatherQuery.mockReturnValue({
      data: sampleWeatherResponse,
      error: undefined,
      isLoading: false,
      isFetching: false,
      refetch: mockRefetch,
    });

    renderWithProviders(<FarmerCropDashboard />);
    expect(mockUseWeatherQuery).toHaveBeenCalledTimes(1);
    expect(mockUseWeatherQuery).toHaveBeenCalledWith({ cropId: 101 }, { skip: false });
    expect(screen.getByText('Farm Weather & Crop Advisory')).toBeInTheDocument();
  });
});
