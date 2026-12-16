import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react-native';
import {
  CropWeatherAdvisoryResponse,
  fetchCropWeatherAdvisory,
  WeatherAdvisoryItem,
} from '../../api/crops';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useI18n } from '../../i18n/I18nContext';
import { AppBadge, AppCard, AppText, SecondaryButton } from '../ui';

export interface WeatherAdvisoryCardProps {
  cropId: number | null | undefined;
}

function renderConditionIcon(
  condition: string | null | undefined,
  iconCode: string | null | undefined,
  size: number,
  color: string
) {
  const cond = (condition || '').toLowerCase();
  if (cond.includes('thunder')) return <CloudLightning size={size} color={color} />;
  if (cond.includes('rain') || cond.includes('drizzle')) {
    return <CloudRain size={size} color={color} />;
  }
  if (cond.includes('fog') || cond.includes('mist') || cond.includes('haze') || cond.includes('smoke')) {
    return <CloudFog size={size} color={color} />;
  }
  if (cond.includes('clear')) return <Sun size={size} color={color} />;
  if (cond.includes('cloud')) {
    if (iconCode && iconCode.startsWith('02')) {
      return <CloudSun size={size} color={color} />;
    }
    return <Cloud size={size} color={color} />;
  }
  return <CloudSun size={size} color={color} />;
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

function sortAdvisories(items: WeatherAdvisoryItem[]): WeatherAdvisoryItem[] {
  const rank: Record<string, number> = { high: 0, medium: 1, low: 2, info: 3 };
  return [...items].sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9));
}

function formatDayLabel(dateStr: string): string {
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

function formatUpdatedTime(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function WeatherAdvisoryCard({ cropId }: WeatherAdvisoryCardProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { colors, radius } = useTheme();
  const { locale, t } = useI18n();
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const enabled = Boolean(cropId && user?.user_type === 'farmer');

  const { data, isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: ['farmer-weather-advisory', user?.id, cropId],
    queryFn: () => fetchCropWeatherAdvisory(cropId as number),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const payload: CropWeatherAdvisoryResponse | null = useMemo(() => {
    if (!data || typeof data !== 'object' || !('status' in data)) return null;
    return data as CropWeatherAdvisoryResponse;
  }, [data]);

  if (!enabled) {
    return null;
  }

  const busy = isRefetching || manualRefreshing;

  const handleManualRefresh = async () => {
    if (!cropId || busy) return;
    setManualRefreshing(true);
    try {
      const fresh = await fetchCropWeatherAdvisory(cropId, { refresh: true });
      queryClient.setQueryData(['farmer-weather-advisory', user?.id, cropId], fresh);
    } catch {
      await refetch();
    } finally {
      setManualRefreshing(false);
    }
  };

  if (isLoading && !payload) {
    return (
      <AppCard variant="elevated" padding="md" borderRadius={radius.lg} style={styles.card}>
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.brand.primary} />
          <AppText variant="bodySmall" color={colors.text.secondary}>
            {t('weather.loadingTitle')}
          </AppText>
        </View>
      </AppCard>
    );
  }

  if (isError && !payload) {
    return (
      <AppCard variant="elevated" padding="md" borderRadius={radius.lg} style={styles.card}>
        <View style={styles.stateBox}>
          <AlertTriangle size={20} color={colors.status.dangerText} />
          <View style={styles.flexOne}>
            <AppText variant="label" weight="bold">
              {t('weather.providerUnavailableTitle')}
            </AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              {t('weather.providerUnavailableDesc')}
            </AppText>
          </View>
        </View>
        <SecondaryButton
          title={t('weather.retry')}
          size="sm"
          loading={busy}
          onPress={() => void refetch()}
        />
      </AppCard>
    );
  }

  if (!payload) {
    return null;
  }

  if (payload.status === 'not_configured') {
    return (
      <AppCard variant="default" padding="md" borderRadius={radius.lg} style={styles.card}>
        <View style={styles.stateBox}>
          <Cloud size={20} color={colors.text.muted} />
          <View style={styles.flexOne}>
            <AppText variant="label" weight="bold">
              {t('weather.notConfiguredTitle')}
            </AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              {t('weather.notConfiguredDesc')}
            </AppText>
          </View>
          <AppBadge label={t('weather.providerLabel')} variant="neutral" size="xs" />
        </View>
      </AppCard>
    );
  }

  if (payload.status === 'location_unavailable') {
    return (
      <AppCard variant="tinted" padding="md" borderRadius={radius.lg} style={styles.card}>
        <View style={styles.stateBox}>
          <MapPin size={20} color={colors.brand.text} />
          <View style={styles.flexOne}>
            <AppText variant="label" weight="bold">
              {t('weather.locationUnavailableTitle')}
            </AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              {t('weather.locationUnavailableDesc')}
            </AppText>
          </View>
        </View>
        <View style={styles.actionRow}>
          <SecondaryButton
            title="Update Profile"
            size="sm"
            onPress={() => router.push('/edit-profile')}
            style={styles.flexOne}
          />
          <SecondaryButton
            title={t('weather.retry')}
            size="sm"
            loading={busy}
            onPress={handleManualRefresh}
            style={styles.flexOne}
          />
        </View>
      </AppCard>
    );
  }

  if (payload.status === 'rate_limited' || payload.status === 'provider_unavailable') {
    const isRate = payload.status === 'rate_limited';
    return (
      <AppCard variant="default" padding="md" borderRadius={radius.lg} style={styles.card}>
        <View style={styles.stateBox}>
          <AlertTriangle size={20} color={colors.status.warningText} />
          <View style={styles.flexOne}>
            <AppText variant="label" weight="bold">
              {isRate ? t('weather.rateLimitedTitle') : t('weather.providerUnavailableTitle')}
            </AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              {isRate ? t('weather.rateLimitedDesc') : t('weather.providerUnavailableDesc')}
            </AppText>
          </View>
        </View>
        <SecondaryButton
          title={t('weather.retry')}
          size="sm"
          loading={busy}
          onPress={handleManualRefresh}
        />
      </AppCard>
    );
  }

  const { current, forecast, advisories, cache, location, retrieved_at } = payload;
  const sortedAdvisories = sortAdvisories(advisories || []);
  const hasRealAlert = sortedAdvisories.some((a) => a.is_alert);
  const currentCondKey = getConditionTranslationKey(current?.condition);
  const currentCondLabel = currentCondKey
    ? t(currentCondKey)
    : current?.condition || current?.description || '—';
  const rainfallText =
    current?.rain_1h_mm !== null && current?.rain_1h_mm !== undefined
      ? `${current.rain_1h_mm} mm`
      : current?.rain_3h_mm !== null && current?.rain_3h_mm !== undefined
      ? `${current.rain_3h_mm} mm`
      : t('weather.noRainRecorded');
  const updatedTime = formatUpdatedTime(retrieved_at);

  return (
    <AppCard variant="elevated" padding="md" borderRadius={radius.lg} style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.flexOne}>
          <View style={styles.badgeLine}>
            <AppText variant="label" weight="bold">
              {t('weather.title')}
            </AppText>
            <AppBadge label={t('weather.providerLabel')} variant="brand" size="xs" />
            <AppBadge
              label={
                cache?.current_hit || cache?.forecast_hit
                  ? t('weather.cachedLabel')
                  : t('weather.liveLabel')
              }
              variant={cache?.is_stale ? 'warning' : 'neutral'}
              size="xs"
            />
          </View>
          <View style={styles.metaLine}>
            <MapPin size={12} color={colors.brand.text} />
            <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
              {location.label}
              {updatedTime ? ` • ${t('weather.updatedAt')} ${updatedTime}` : ''}
            </AppText>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleManualRefresh}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t('weather.refresh')}
          style={[
            styles.refreshBtn,
            {
              backgroundColor: colors.background.container,
              borderColor: colors.border.subtle,
              borderRadius: radius.md,
            },
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.brand.primary} />
          ) : (
            <RefreshCw size={15} color={colors.brand.text} />
          )}
        </TouchableOpacity>
      </View>

      {/* Stale Banner */}
      {(payload.status === 'stale' || cache?.is_stale) && (
        <View
          style={[
            styles.staleBanner,
            {
              backgroundColor: colors.status.warningMuted,
              borderColor: colors.status.warning,
              borderRadius: radius.md,
            },
          ]}
        >
          <AlertTriangle size={15} color={colors.status.warningText} />
          <View style={styles.flexOne}>
            <AppText variant="caption" weight="bold" color={colors.status.warningText}>
              {t('weather.staleTitle')}
            </AppText>
            <AppText variant="caption" color={colors.status.warningText}>
              {t('weather.staleDesc')}
            </AppText>
          </View>
        </View>
      )}

      {/* Current Conditions */}
      <View
        style={[
          styles.currentBox,
          {
            backgroundColor: colors.background.container,
            borderColor: colors.border.subtle,
            borderRadius: radius.md,
          },
        ]}
      >
        <View style={styles.currentTop}>
          <View>
            <AppText variant="caption" color={colors.text.muted}>
              {t('weather.currentTitle')}
            </AppText>
            <View style={styles.tempRow}>
              <AppText variant="h1" weight="bold" tabularNums>
                {current?.temperature_c !== null && current?.temperature_c !== undefined
                  ? `${Math.round(current.temperature_c)}°C`
                  : '—'}
              </AppText>
              {current?.feels_like_c !== null && current?.feels_like_c !== undefined && (
                <AppText variant="caption" color={colors.text.secondary} tabularNums>
                  {t('weather.feelsLike')} {Math.round(current.feels_like_c)}°C
                </AppText>
              )}
            </View>
            <AppText variant="bodySmall" weight="semibold" color={colors.brand.text}>
              {currentCondLabel}
            </AppText>
          </View>

          <View
            style={[
              styles.weatherIconBox,
              { backgroundColor: colors.semantic.primaryContainer, borderRadius: radius.md },
            ]}
          >
            {renderConditionIcon(
              current?.condition,
              current?.icon,
              26,
              colors.semantic.onPrimaryContainer
            )}
          </View>
        </View>

        <View style={[styles.metricsRow, { borderTopColor: colors.border.subtle }]}>
          <View style={styles.metricCol}>
            <View style={styles.metricHead}>
              <Droplets size={12} color={colors.status.infoText} />
              <AppText variant="caption" color={colors.text.muted}>
                {t('weather.humidity')}
              </AppText>
            </View>
            <AppText variant="label" weight="bold" tabularNums>
              {current?.humidity_pct !== null && current?.humidity_pct !== undefined
                ? `${current.humidity_pct}%`
                : '—'}
            </AppText>
          </View>

          <View style={styles.metricCol}>
            <View style={styles.metricHead}>
              <Wind size={12} color={colors.brand.text} />
              <AppText variant="caption" color={colors.text.muted}>
                {t('weather.wind')}
              </AppText>
            </View>
            <AppText variant="label" weight="bold" tabularNums>
              {current?.wind_speed_kmh !== null && current?.wind_speed_kmh !== undefined
                ? `${current.wind_speed_kmh} km/h`
                : '—'}
            </AppText>
          </View>

          <View style={styles.metricCol}>
            <View style={styles.metricHead}>
              <CloudRain size={12} color={colors.status.infoText} />
              <AppText variant="caption" color={colors.text.muted}>
                {t('weather.rainfall')}
              </AppText>
            </View>
            <AppText variant="label" weight="bold" tabularNums>
              {rainfallText}
            </AppText>
          </View>
        </View>
      </View>

      {/* 5-Day Forecast */}
      {forecast.length > 0 && (
        <View style={styles.sectionBlock}>
          <AppText variant="caption" weight="bold" color={colors.text.secondary}>
            {t('weather.forecastTitle')}
          </AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.forecastScroll}
          >
            {forecast.map((day) => {
              const condKey = getConditionTranslationKey(day.condition);
              const condText = condKey ? t(condKey) : day.condition || '—';
              return (
                <View
                  key={day.date}
                  style={[
                    styles.dayTile,
                    {
                      backgroundColor: colors.background.container,
                      borderColor: colors.border.subtle,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <AppText variant="caption" weight="bold" numberOfLines={1}>
                    {formatDayLabel(day.date)}
                  </AppText>
                  <View style={styles.dayIconRow}>
                    {renderConditionIcon(day.condition, day.icon, 18, colors.brand.primary)}
                    <AppText variant="label" weight="bold" tabularNums>
                      {day.temp_max_c !== null ? `${Math.round(day.temp_max_c)}°` : '—'}/
                      {day.temp_min_c !== null ? `${Math.round(day.temp_min_c)}°` : '—'}
                    </AppText>
                  </View>
                  <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                    {condText}
                  </AppText>
                  {(day.rain_probability_pct !== null || day.rain_volume_mm !== null) && (
                    <AppText variant="caption" color={colors.status.infoText} tabularNums>
                      {day.rain_probability_pct !== null ? `${day.rain_probability_pct}%` : ''}
                      {day.rain_probability_pct !== null && day.rain_volume_mm !== null ? ' · ' : ''}
                      {day.rain_volume_mm !== null ? `${day.rain_volume_mm} mm` : ''}
                    </AppText>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Farmket Advisory Section */}
      <View style={styles.sectionBlock}>
        <View style={styles.advisoryHeader}>
          <View style={styles.advisoryTitleRow}>
            <Sparkles size={14} color={colors.brand.primary} />
            <AppText variant="caption" weight="bold" color={colors.text.secondary}>
              {t('weather.advisoriesTitle')}
            </AppText>
          </View>
          <AppBadge label={t('weather.advisorySourceLabel')} variant="neutral" size="xs" />
        </View>

        {!hasRealAlert ? (
          <View
            style={[
              styles.advisoryCard,
              {
                backgroundColor: colors.background.container,
                borderColor: colors.border.subtle,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={styles.stateBox}>
              <CheckCircle2 size={16} color={colors.status.successText} />
              <View style={styles.flexOne}>
                <AppText variant="label" weight="bold">
                  {t('weather.noSignificantAlertTitle')}
                </AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  {t('weather.noSignificantAlertDesc')}
                </AppText>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.advisoriesList}>
            {sortedAdvisories.map((adv, idx) => {
              const typeLabel = t(`weather.advisoryTypes.${adv.advisory_type}`, adv.title);
              const desc =
                locale === 'en'
                  ? adv.description
                  : t(`weather.advisoryGuidance.${adv.advisory_type}`, adv.description);
              const badgeVariant =
                adv.severity === 'high'
                  ? 'danger'
                  : adv.severity === 'medium'
                  ? 'warning'
                  : adv.severity === 'low'
                  ? 'info'
                  : 'neutral';

              return (
                <View
                  key={`${adv.advisory_type}-${idx}`}
                  style={[
                    styles.advisoryCard,
                    {
                      backgroundColor: colors.background.container,
                      borderColor: colors.border.subtle,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <View style={styles.badgeLine}>
                    <AppBadge label={typeLabel} variant={badgeVariant} size="xs" />
                    <AppText variant="bodySmall" weight="bold" style={styles.flexOne} numberOfLines={1}>
                      {locale === 'en' ? adv.title : typeLabel}
                    </AppText>
                  </View>
                  <AppText variant="caption" color={colors.text.secondary}>
                    {desc}
                  </AppText>
                  <View style={styles.windowLine}>
                    <Clock size={11} color={colors.text.muted} />
                    <AppText variant="caption" color={colors.text.muted} tabularNums>
                      {adv.relevant_window}
                    </AppText>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <AppText variant="caption" color={colors.text.muted}>
          {t('weather.disclaimer')}
        </AppText>
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  stateBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  badgeLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staleBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderWidth: 1,
  },
  currentBox: {
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  currentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  tempRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 2,
  },
  weatherIconBox: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  metricCol: {
    flex: 1,
    gap: 2,
  },
  metricHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sectionBlock: {
    gap: 8,
  },
  forecastScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  dayTile: {
    width: 112,
    padding: 10,
    borderWidth: 1,
    gap: 4,
  },
  dayIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  advisoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  advisoryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  advisoriesList: {
    gap: 8,
  },
  advisoryCard: {
    padding: 10,
    borderWidth: 1,
    gap: 4,
  },
  windowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
});
