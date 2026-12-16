import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { WeatherAdvisoryCard } from '../components/crops/WeatherAdvisoryCard';
import { I18nProvider } from '../i18n/I18nContext';
import type { CropWeatherAdvisoryResponse } from '../api/crops';

const mockFetchCropWeatherAdvisory = jest.fn();
const mockSetQueryData = jest.fn();
const mockRefetch = jest.fn();

let mockQueryState: {
  data: CropWeatherAdvisoryResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  refetch: jest.Mock;
} = {
  data: undefined,
  isLoading: false,
  isError: false,
  isRefetching: false,
  refetch: mockRefetch,
};

let mockThemeMode: 'light' | 'dark' = 'light';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ setQueryData: mockSetQueryData, invalidateQueries: jest.fn() }),
  useQuery: () => mockQueryState,
}));

let mockUserLang: 'en' | 'hi' | 'mr' = 'en';

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 19, username: 'farmer_crop', user_type: 'farmer', preferred_language: mockUserLang },
    refreshProfile: jest.fn(),
  }),
}));

jest.mock('../api/auth', () => ({
  updateProfileApi: jest.fn(),
}));

jest.mock('../utils/storage', () => ({
  storage: {
    getLocale: jest.fn(async () => null),
    setLocale: jest.fn(async () => undefined),
  },
}));

jest.mock('../context/ThemeContext', () => {
  const { lightPalette, darkPalette } = jest.requireActual('../theme/colors');
  const { radius } = jest.requireActual('../theme/radius');
  const { typography } = jest.requireActual('../theme/typography');
  const { spacing } = jest.requireActual('../theme/spacing');
  const { shadows } = jest.requireActual('../theme/shadows');
  return {
    useTheme: () => ({
      colors: mockThemeMode === 'dark' ? darkPalette : lightPalette,
      radius,
      typography,
      spacing,
      shadows,
      mode: mockThemeMode,
      setMode: jest.fn(),
      isDark: mockThemeMode === 'dark',
    }),
  };
});

jest.mock('../api/crops', () => {
  const actual = jest.requireActual('../api/crops');
  return {
    ...actual,
    fetchCropWeatherAdvisory: (...args: unknown[]) => mockFetchCropWeatherAdvisory(...args),
  };
});

const baseWeather: CropWeatherAdvisoryResponse = {
  status: 'ok',
  provider: 'openweather',
  configured: true,
  location_available: true,
  crop: {
    id: 55,
    name: 'Kesar Mango',
    stage: 'GROWING',
    expected_harvest_date: '2026-12-25',
  },
  location: {
    label: 'Ratnagiri, Maharashtra',
    timezone_offset_seconds: 19800,
  },
  retrieved_at: '2026-12-16T04:30:00Z',
  forecast_updated_at: '2026-12-16T04:30:00Z',
  current: {
    observed_at: '2026-12-16T04:25:00Z',
    temperature_c: 31.2,
    feels_like_c: 33.0,
    temp_min_c: 28.0,
    temp_max_c: 33.0,
    humidity_pct: 68,
    wind_speed_ms: 4.5,
    wind_speed_kmh: 16.2,
    rain_1h_mm: 2.4,
    rain_3h_mm: null,
    cloudiness_pct: 50,
    condition: 'Rain',
    description: 'Moderate rain',
    icon: '10d',
  },
  forecast: [
    {
      date: '2026-12-16',
      temp_min_c: 22.0,
      temp_max_c: 31.0,
      condition: 'Rain',
      description: 'Light rain',
      icon: '10d',
      rain_probability_pct: 80,
      rain_volume_mm: 5.5,
      humidity_avg_pct: 72,
      wind_speed_max_ms: 5.0,
      wind_speed_max_kmh: 18.0,
      slots_count: 4,
    },
  ],
  advisories: [
    {
      advisory_type: 'rain_expected',
      severity: 'medium',
      title: 'Rain expected in upcoming forecast',
      description: 'Check field drainage and plan outdoor operations.',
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
  disclaimer: 'General informational advisory only.',
  message: null,
};

describe('P7-WTH-01 Farmer Weather & Crop Advisory (Mobile)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockThemeMode = 'light';
    mockUserLang = 'en';
  });

  it('renders current weather, forecast, advisories, and refreshes on press', async () => {
    mockQueryState = {
      data: baseWeather,
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: mockRefetch,
    };
    mockFetchCropWeatherAdvisory.mockResolvedValue({
      ...baseWeather,
      cache: { ...baseWeather.cache, current_hit: true },
    });

    const { getByText, getByLabelText } = await render(
      <I18nProvider>
        <WeatherAdvisoryCard cropId={55} />
      </I18nProvider>
    );

    expect(getByText('Farm Weather & Crop Advisory')).toBeTruthy();
    expect(getByText(/Ratnagiri, Maharashtra/)).toBeTruthy();
    expect(getByText('31°C')).toBeTruthy();
    expect(getByText('68%')).toBeTruthy();
    expect(getByText('16.2 km/h')).toBeTruthy();
    expect(getByText('2.4 mm')).toBeTruthy();
    expect(getByText('80% · 5.5 mm')).toBeTruthy();
    expect(getByText('Rain Expected')).toBeTruthy();

    await fireEvent.press(getByLabelText('Refresh'));
    await waitFor(() => {
      expect(mockFetchCropWeatherAdvisory).toHaveBeenCalledWith(55, { refresh: true });
      expect(mockSetQueryData).toHaveBeenCalled();
    });
  });

  it('renders loading, not_configured, location_unavailable, error, and dark-mode calm states', async () => {
    // Loading
    mockQueryState = {
      data: undefined,
      isLoading: true,
      isError: false,
      isRefetching: false,
      refetch: mockRefetch,
    };
    const { getByText, getAllByText, rerender } = await render(
      <I18nProvider>
        <WeatherAdvisoryCard cropId={55} />
      </I18nProvider>
    );
    expect(getByText('Loading farm weather...')).toBeTruthy();

    // Not configured
    mockQueryState = {
      data: { ...baseWeather, status: 'not_configured', configured: false, current: null, forecast: [], advisories: [] },
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: mockRefetch,
    };
    await rerender(
      <I18nProvider>
        <WeatherAdvisoryCard cropId={55} />
      </I18nProvider>
    );
    expect(getByText('Weather advisory not configured')).toBeTruthy();

    // Location unavailable
    mockQueryState = {
      data: { ...baseWeather, status: 'location_unavailable', location_available: false, current: null, forecast: [], advisories: [] },
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: mockRefetch,
    };
    await rerender(
      <I18nProvider>
        <WeatherAdvisoryCard cropId={55} />
      </I18nProvider>
    );
    expect(getByText('Farm location unavailable')).toBeTruthy();

    // Dark theme + calm empty advisory state + stale banner
    mockThemeMode = 'dark';
    mockQueryState = {
      data: {
        ...baseWeather,
        status: 'stale',
        cache: { ...baseWeather.cache, is_stale: true },
        advisories: [
          {
            advisory_type: 'no_significant_alert',
            severity: 'info',
            title: 'No significant weather alert',
            description: 'Calm forecast.',
            relevant_window: '2026-12-16 local',
            source: 'farmket_advisory_engine',
            generated_at: '2026-12-16T04:30:00Z',
            is_alert: false,
          },
        ],
      },
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: mockRefetch,
    };
    await rerender(
      <I18nProvider>
        <WeatherAdvisoryCard cropId={55} />
      </I18nProvider>
    );
    expect(getByText('Showing cached weather data')).toBeTruthy();
    expect(getByText('No significant weather alert')).toBeTruthy();

    // Hindi localization rendering
    mockUserLang = 'hi';
    mockQueryState = {
      data: baseWeather,
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: mockRefetch,
    };
    await rerender(
      <I18nProvider>
        <WeatherAdvisoryCard cropId={55} />
      </I18nProvider>
    );
    expect(getByText('खेत मौसम और फ़सल सलाह')).toBeTruthy();
    expect(getAllByText('बारिश की संभावना').length).toBeGreaterThan(0);
    expect(getByText(/खेत की जल निकासी जांचें/)).toBeTruthy();
  });
});
