import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  AppIcon,
  Badge,
  Button,
  Skeleton,
  type AppIconName,
  type BadgeVariant,
} from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { formatDate } from '@/lib/utils';
import type {
  CropWeatherAdvisoryResponse,
  WeatherAdvisoryItem,
  WeatherAdvisorySeverity,
} from '@/types/crops';
import {
  useGetCropWeatherAdvisoryQuery,
  useLazyGetCropWeatherAdvisoryQuery,
} from '../cropsApi';

export interface WeatherAdvisoryPanelProps {
  cropId: number | null | undefined;
}

function resolveWeatherIconName(condition?: string | null, iconCode?: string | null): AppIconName {
  const cond = (condition || '').toLowerCase();
  if (cond.includes('thunder')) return 'cloud-lightning';
  if (cond.includes('rain') || cond.includes('drizzle')) return 'cloud-rain';
  if (cond.includes('fog') || cond.includes('mist') || cond.includes('haze') || cond.includes('smoke')) {
    return 'cloud-fog';
  }
  if (cond.includes('clear')) return 'sun';
  if (cond.includes('cloud')) {
    if (iconCode && iconCode.startsWith('02')) return 'cloud-sun';
    return 'cloud';
  }
  return 'cloud-sun';
}

function getConditionTranslationKey(condition?: string | null): string | null {
  const cond = (condition || '').toLowerCase();
  if (cond.includes('thunder')) return 'weather.conditions.thunderstorm';
  if (cond.includes('drizzle')) return 'weather.conditions.drizzle';
  if (cond.includes('rain')) return 'weather.conditions.rain';
  if (cond.includes('snow')) return 'weather.conditions.snow';
  if (cond.includes('fog')) return 'weather.conditions.fog';
  if (cond.includes('mist')) return 'weather.conditions.mist';
  if (cond.includes('haze')) return 'weather.conditions.haze';
  if (cond.includes('cloud')) return 'weather.conditions.clouds';
  if (cond.includes('clear')) return 'weather.conditions.clear';
  return null;
}

function getSeverityBadgeVariant(severity: WeatherAdvisorySeverity, isAlert: boolean): BadgeVariant {
  if (!isAlert) return 'success';
  switch (severity) {
    case 'high':
      return 'danger';
    case 'medium':
      return 'warning';
    case 'low':
      return 'info';
    default:
      return 'neutral';
  }
}

function sortAdvisories(items: WeatherAdvisoryItem[]): WeatherAdvisoryItem[] {
  const rank: Record<string, number> = { high: 0, medium: 1, low: 2, info: 3 };
  return [...items].sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9));
}

function formatTimeLabel(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDayShort(dateStr: string): string {
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

function extractErrorPayload(error: unknown): CropWeatherAdvisoryResponse | null {
  if (!error || typeof error !== 'object') return null;
  if ('data' in error) {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === 'object' && 'status' in data) {
      return data as CropWeatherAdvisoryResponse;
    }
  }
  return null;
}

const WeatherSkeleton = () => (
  <section
    aria-label="Loading farm weather"
    className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-5 space-y-4"
  >
    <div className="flex items-center justify-between gap-3">
      <div className="space-y-2">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-3.5 w-64" />
      </div>
      <Skeleton className="h-9 w-24 rounded-[var(--radius-button)]" />
    </div>
    <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-4">
      <Skeleton className="min-[840px]:col-span-5 h-40 rounded-[var(--radius-md)]" />
      <Skeleton className="min-[840px]:col-span-7 h-40 rounded-[var(--radius-md)]" />
    </div>
    <Skeleton className="h-24 w-full rounded-[var(--radius-md)]" />
  </section>
);

export const WeatherAdvisoryPanel: React.FC<WeatherAdvisoryPanelProps> = ({ cropId }) => {
  const { locale, t } = useI18n();
  const skipQuery = !cropId;

  const {
    data,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useGetCropWeatherAdvisoryQuery(
    { cropId: cropId ?? 0 },
    { skip: skipQuery }
  );

  const [triggerRefresh, { isFetching: isManualRefreshing }] = useLazyGetCropWeatherAdvisoryQuery();

  const resolvedPayload = useMemo(
    () => data ?? extractErrorPayload(error),
    [data, error]
  );

  if (skipQuery) {
    return null;
  }

  const busy = isFetching || isManualRefreshing;

  const handleRefresh = () => {
    if (!cropId || busy) return;
    if (error && !resolvedPayload) {
      void refetch();
      return;
    }
    void triggerRefresh({ cropId, refresh: true });
  };

  if (isLoading && !resolvedPayload) {
    return <WeatherSkeleton />;
  }

  // Network or unexpected error without structured payload
  if (error && !resolvedPayload) {
    return (
      <section className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-5">
        <Alert
          variant="danger"
          title={t('weather.providerUnavailableTitle')}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              isLoading={busy}
              leftIcon={<AppIcon name="refresh" size="sm" />}
            >
              {t('weather.retry')}
            </Button>
          }
        >
          {t('weather.providerUnavailableDesc')}
        </Alert>
      </section>
    );
  }

  if (!resolvedPayload) {
    return null;
  }

  const { status } = resolvedPayload;

  if (status === 'not_configured') {
    return (
      <section className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[var(--radius-md)] bg-surface-container flex items-center justify-center text-on-surface-variant shrink-0">
              <AppIcon name="cloud" size="md" />
            </div>
            <div>
              <h2 className="type-subtitle text-on-surface">{t('weather.notConfiguredTitle')}</h2>
              <p className="type-body text-on-surface-variant mt-0.5">
                {t('weather.notConfiguredDesc')}
              </p>
            </div>
          </div>
          <Badge variant="neutral" size="sm">
            {t('weather.providerLabel')}
          </Badge>
        </div>
      </section>
    );
  }

  if (status === 'location_unavailable') {
    return (
      <section className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-5">
        <Alert
          variant="info"
          icon={<AppIcon name="map-pin" size="nav" />}
          title={t('weather.locationUnavailableTitle')}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/dashboard/profile"
                className="inline-flex items-center gap-1.5 min-h-[var(--size-control-sm-h)] px-3 rounded-[var(--radius-button)] bg-primary text-on-primary type-label focus-ring"
              >
                <AppIcon name="map-pin" size="sm" />
                <span>Update Profile Location</span>
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                isLoading={busy}
                leftIcon={<AppIcon name="refresh" size="sm" />}
              >
                {t('weather.retry')}
              </Button>
            </div>
          }
        >
          {t('weather.locationUnavailableDesc')}
        </Alert>
      </section>
    );
  }

  if (status === 'rate_limited' || status === 'provider_unavailable') {
    const isRateLimited = status === 'rate_limited';
    return (
      <section className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-5">
        <Alert
          variant="warning"
          title={
            isRateLimited
              ? t('weather.rateLimitedTitle')
              : t('weather.providerUnavailableTitle')
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              isLoading={busy}
              leftIcon={<AppIcon name="refresh" size="sm" />}
            >
              {t('weather.retry')}
            </Button>
          }
        >
          {isRateLimited
            ? t('weather.rateLimitedDesc')
            : t('weather.providerUnavailableDesc')}
        </Alert>
      </section>
    );
  }

  const { current, forecast, advisories, cache, location, retrieved_at } = resolvedPayload;
  const sortedAdvisories = sortAdvisories(advisories || []);
  const hasRealAlert = sortedAdvisories.some((a) => a.is_alert);
  const currentCondKey = getConditionTranslationKey(current?.condition);
  const currentCondLabel = currentCondKey
    ? t(currentCondKey)
    : current?.condition || current?.description || '—';

  const rainfallText =
    current?.rain_1h_mm !== null && current?.rain_1h_mm !== undefined
      ? `${current.rain_1h_mm} mm/1h`
      : current?.rain_3h_mm !== null && current?.rain_3h_mm !== undefined
      ? `${current.rain_3h_mm} mm/3h`
      : t('weather.noRainRecorded');

  const isCached = Boolean(cache?.current_hit || cache?.forecast_hit);
  const updatedLabel = formatTimeLabel(retrieved_at);

  return (
    <section
      aria-label={t('weather.title')}
      className="rounded-[var(--radius-card)] border border-outline-variant bg-surface p-4 min-[600px]:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="type-subtitle text-on-surface">{t('weather.title')}</h2>
            <Badge variant="brand" size="sm">
              {t('weather.providerLabel')}
            </Badge>
            <Badge variant={cache?.is_stale ? 'warning' : 'neutral'} size="sm">
              {isCached ? t('weather.cachedLabel') : t('weather.liveLabel')}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 type-caption text-on-surface-variant">
            <span className="inline-flex items-center gap-1 font-medium text-on-surface">
              <AppIcon name="map-pin" size="xs" className="text-primary" />
              {location.label}
            </span>
            {updatedLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <AppIcon name="clock" size="xs" />
                  {t('weather.updatedAt')}: {updatedLabel}
                </span>
              </>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          isLoading={busy}
          leftIcon={<AppIcon name="refresh" size="sm" />}
        >
          {t('weather.refresh')}
        </Button>
      </div>

      {/* Stale Cache Banner */}
      {(status === 'stale' || cache?.is_stale) && (
        <Alert
          variant="warning"
          title={t('weather.staleTitle')}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              isLoading={busy}
              leftIcon={<AppIcon name="refresh" size="sm" />}
            >
              {t('weather.retry')}
            </Button>
          }
        >
          {t('weather.staleDesc')}
        </Alert>
      )}

      {/* Current Weather + 5-Day Forecast Grid */}
      <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-4">
        {/* Current Conditions Card */}
        <div className="min-[840px]:col-span-5 rounded-[var(--radius-md)] border border-outline-variant bg-surface-container p-4 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="type-overline text-on-surface-variant">
                {t('weather.currentTitle')}
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-bold text-on-surface tabular-nums">
                  {current?.temperature_c !== null && current?.temperature_c !== undefined
                    ? `${Math.round(current.temperature_c)}°C`
                    : '—'}
                </span>
                {current?.feels_like_c !== null && current?.feels_like_c !== undefined && (
                  <span className="type-caption text-on-surface-variant tabular-nums">
                    {t('weather.feelsLike')} {Math.round(current.feels_like_c)}°C
                  </span>
                )}
              </div>
              <p className="type-label text-primary mt-1">
                {currentCondLabel}
                {current?.description &&
                current.description.toLowerCase() !== currentCondLabel.toLowerCase()
                  ? ` · ${current.description}`
                  : ''}
              </p>
            </div>
            <div className="w-12 h-12 rounded-[var(--radius-md)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <AppIcon
                name={resolveWeatherIconName(current?.condition, current?.icon)}
                size="xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-outline-variant">
            <div>
              <p className="type-caption text-on-surface-variant flex items-center gap-1">
                <AppIcon name="droplets" size="xs" className="text-info" />
                <span>{t('weather.humidity')}</span>
              </p>
              <p className="type-label text-on-surface tabular-nums mt-0.5">
                {current?.humidity_pct !== null && current?.humidity_pct !== undefined
                  ? `${current.humidity_pct}%`
                  : '—'}
              </p>
            </div>

            <div>
              <p className="type-caption text-on-surface-variant flex items-center gap-1">
                <AppIcon name="wind" size="xs" className="text-primary" />
                <span>{t('weather.wind')}</span>
              </p>
              <p className="type-label text-on-surface tabular-nums mt-0.5">
                {current?.wind_speed_kmh !== null && current?.wind_speed_kmh !== undefined
                  ? `${current.wind_speed_kmh} km/h`
                  : '—'}
              </p>
            </div>

            <div>
              <p className="type-caption text-on-surface-variant flex items-center gap-1">
                <AppIcon name="cloud-rain" size="xs" className="text-info" />
                <span>{t('weather.rainfall')}</span>
              </p>
              <p className="type-label text-on-surface tabular-nums mt-0.5">{rainfallText}</p>
            </div>
          </div>
        </div>

        {/* 5-Day Forecast Strip */}
        <div className="min-[840px]:col-span-7 rounded-[var(--radius-md)] border border-outline-variant bg-surface-container p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="type-overline text-on-surface-variant">
              {t('weather.forecastTitle')}
            </p>
            {resolvedPayload.forecast_updated_at && (
              <span className="type-caption text-on-surface-variant tabular-nums">
                {t('weather.forecastUpdatedAt')}: {formatTimeLabel(resolvedPayload.forecast_updated_at)}
              </span>
            )}
          </div>

          {forecast.length === 0 ? (
            <p className="type-body text-on-surface-variant py-6 text-center">
              {t('weather.providerUnavailableDesc')}
            </p>
          ) : (
            <div className="grid grid-cols-2 min-[600px]:grid-cols-5 gap-2.5">
              {forecast.map((day) => {
                const condKey = getConditionTranslationKey(day.condition);
                const condText = condKey ? t(condKey) : day.condition || '—';
                return (
                  <div
                    key={day.date}
                    className="rounded-[var(--radius-md)] border border-outline-variant bg-surface p-2.5 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="type-caption font-semibold text-on-surface truncate">
                        {formatDayShort(day.date)}
                      </span>
                      <AppIcon
                        name={resolveWeatherIconName(day.condition, day.icon)}
                        size="sm"
                        className="text-primary shrink-0"
                      />
                    </div>

                    <div>
                      <p className="type-label text-on-surface tabular-nums">
                        {day.temp_max_c !== null ? `${Math.round(day.temp_max_c)}°` : '—'}
                        <span className="text-on-surface-variant font-normal">
                          {' / '}
                          {day.temp_min_c !== null ? `${Math.round(day.temp_min_c)}°` : '—'}
                        </span>
                      </p>
                      <p className="type-caption text-on-surface-variant truncate">{condText}</p>
                    </div>

                    {(day.rain_probability_pct !== null || day.rain_volume_mm !== null) && (
                      <div className="pt-1.5 border-t border-outline-variant flex items-center justify-between gap-1 type-caption text-info tabular-nums">
                        {day.rain_probability_pct !== null && (
                          <span title={t('weather.rainChance')}>
                            {day.rain_probability_pct}%
                          </span>
                        )}
                        {day.rain_volume_mm !== null && (
                          <span title={t('weather.rainVolume')}>
                            {day.rain_volume_mm} mm
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Farmket Advisory Section */}
      <div className="space-y-2.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AppIcon name="sparkles" size="sm" className="text-primary" />
            <h3 className="type-label font-semibold text-on-surface">
              {t('weather.advisoriesTitle')}
            </h3>
            <Badge variant="outline" size="sm">
              {t('weather.advisorySourceLabel')}
            </Badge>
          </div>
          {resolvedPayload.crop?.expected_harvest_date && (
            <span className="type-caption text-on-surface-variant">
              {resolvedPayload.crop.name} · {formatDate(resolvedPayload.crop.expected_harvest_date)}
            </span>
          )}
        </div>

        {!hasRealAlert ? (
          <div className="rounded-[var(--radius-md)] border border-outline-variant bg-surface-container p-3.5 flex items-start gap-3">
            <AppIcon name="check-circle" size="md" className="text-success mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="type-label text-on-surface">{t('weather.noSignificantAlertTitle')}</p>
              <p className="type-caption text-on-surface-variant mt-0.5">
                {t('weather.noSignificantAlertDesc')}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-2.5">
            {sortedAdvisories.map((adv, idx) => {
              const typeLabel = t(`weather.advisoryTypes.${adv.advisory_type}`, adv.title);
              const guidanceText =
                locale === 'en'
                  ? adv.description
                  : t(`weather.advisoryGuidance.${adv.advisory_type}`, adv.description);

              return (
                <div
                  key={`${adv.advisory_type}-${idx}`}
                  className="rounded-[var(--radius-md)] border border-outline-variant bg-surface-container p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge
                        variant={getSeverityBadgeVariant(adv.severity, adv.is_alert)}
                        size="sm"
                      >
                        {typeLabel}
                      </Badge>
                      <span className="type-label text-on-surface truncate">
                        {locale === 'en' ? adv.title : typeLabel}
                      </span>
                    </div>
                  </div>
                  <p className="type-caption text-on-surface-variant leading-relaxed">
                    {guidanceText}
                  </p>
                  <p className="type-caption text-on-surface-variant flex items-center gap-1 tabular-nums">
                    <AppIcon name="clock" size="xs" />
                    <span>{adv.relevant_window}</span>
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <p className="type-caption text-on-surface-variant">{t('weather.disclaimer')}</p>
      </div>
    </section>
  );
};

export default WeatherAdvisoryPanel;
