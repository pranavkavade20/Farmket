import hashlib
import json
import logging
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone as dt_timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any

from django.conf import settings

logger = logging.getLogger(__name__)

DEFAULT_IST_OFFSET_SECONDS = 19800  # +05:30


class WeatherAdapterError(Exception):
    """Base exception for weather provider failures."""


class WeatherConfigurationError(WeatherAdapterError):
    """Raised when OpenWeather is disabled or missing an API key."""


class WeatherRateLimitError(WeatherAdapterError):
    """Raised when the upstream weather provider returns HTTP 429."""


class WeatherProviderError(WeatherAdapterError):
    """Raised when the upstream weather provider fails, times out, or returns invalid data."""


def round_coordinates(
    latitude: Any,
    longitude: Any,
    decimals: int | None = None,
) -> tuple[str, str]:
    """
    Round raw farmer coordinates onto a coarse privacy-preserving grid.
    Returns formatted decimal strings (e.g. ('16.70', '74.24')) suitable for
    external provider queries and shared cache keys without retaining raw precision.
    """
    if latitude is None or longitude is None:
        raise ValueError('Latitude and longitude are required.')

    precision = (
        int(decimals)
        if decimals is not None
        else int(getattr(settings, 'WEATHER_COORDINATE_DECIMALS', 2))
    )
    precision = max(0, min(precision, 2))

    try:
        lat_dec = Decimal(str(latitude))
        lon_dec = Decimal(str(longitude))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise ValueError('Invalid coordinate format.') from exc

    if lat_dec < Decimal('-90') or lat_dec > Decimal('90'):
        raise ValueError('Latitude out of range.')
    if lon_dec < Decimal('-180') or lon_dec > Decimal('180'):
        raise ValueError('Longitude out of range.')

    quant = Decimal('1') if precision == 0 else Decimal('1.' + ('0' * precision))
    lat_rounded = lat_dec.quantize(quant, rounding=ROUND_HALF_UP)
    lon_rounded = lon_dec.quantize(quant, rounding=ROUND_HALF_UP)

    if lat_rounded == Decimal('0'):
        lat_rounded = Decimal('0').quantize(quant)
    if lon_rounded == Decimal('0'):
        lon_rounded = Decimal('0').quantize(quant)

    return f'{lat_rounded:.{precision}f}', f'{lon_rounded:.{precision}f}'


def build_grid_id(lat_str: str, lon_str: str) -> str:
    """Return a non-reversible short grid digest for safe logging and diagnostics."""
    return hashlib.sha256(f'{lat_str},{lon_str}'.encode('utf-8')).hexdigest()[:12]


def _safe_float(value: Any, decimals: int = 1) -> float | None:
    if value is None:
        return None
    try:
        return round(float(value), decimals)
    except (TypeError, ValueError):
        return None


def _safe_int(value: Any) -> int | None:
    if value is None:
        return None
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return None


def _iso_from_unix(timestamp: Any) -> str | None:
    if timestamp is None:
        return None
    try:
        return datetime.fromtimestamp(float(timestamp), tz=dt_timezone.utc).isoformat()
    except (TypeError, ValueError, OverflowError, OSError):
        return None


class WeatherAdvisoryAdapter:
    """
    Adapter for the standard free OpenWeather 2.5 Current Weather (/weather)
    and 5-day/3-hour Forecast (/forecast) endpoints.
    Never uses paid One Call 3.0/4.0 APIs, never logs API keys or raw coordinates,
    and normalizes provider responses into a stable Farmket contract.
    """

    PROVIDER_NAME = 'openweather'
    RETRYABLE_HTTP_STATUSES = {500, 502, 503, 504}

    def __init__(
        self,
        *,
        api_key: str | None = None,
        base_url: str | None = None,
        enabled: bool | None = None,
        timeout_seconds: float | None = None,
        max_retries: int | None = None,
    ):
        self.api_key = (
            api_key
            if api_key is not None
            else getattr(settings, 'OPENWEATHER_API_KEY', '')
        ).strip()
        self.base_url = (
            base_url
            if base_url is not None
            else getattr(settings, 'OPENWEATHER_BASE_URL', 'https://api.openweathermap.org/data/2.5')
        ).strip().rstrip('/')
        self.enabled = (
            bool(enabled)
            if enabled is not None
            else bool(getattr(settings, 'OPENWEATHER_ENABLED', True))
        )
        self.timeout_seconds = float(
            timeout_seconds
            if timeout_seconds is not None
            else getattr(settings, 'OPENWEATHER_TIMEOUT_SECONDS', 5.0)
        )
        self.max_retries = max(
            0,
            int(
                max_retries
                if max_retries is not None
                else getattr(settings, 'OPENWEATHER_MAX_RETRIES', 2)
            ),
        )

    def is_configured(self) -> bool:
        return bool(self.enabled and self.api_key and self.base_url)

    def ensure_configured(self) -> None:
        if not self.enabled:
            raise WeatherConfigurationError('Weather provider is disabled.')
        if not self.api_key:
            raise WeatherConfigurationError('OpenWeather API key is not configured.')
        if not self.base_url:
            raise WeatherConfigurationError('OpenWeather base URL is not configured.')

    def _request_json(self, endpoint: str, lat_str: str, lon_str: str, grid_id: str) -> dict[str, Any]:
        self.ensure_configured()
        clean_endpoint = endpoint.lstrip('/')
        query = urllib.parse.urlencode(
            {
                'lat': lat_str,
                'lon': lon_str,
                'appid': self.api_key,
                'units': 'metric',
            }
        )
        url = f'{self.base_url}/{clean_endpoint}?{query}'
        req = urllib.request.Request(
            url=url,
            headers={'Accept': 'application/json', 'User-Agent': 'FarmketWeatherAdapter/1.0'},
            method='GET',
        )

        last_exc: Exception | None = None
        attempts = self.max_retries + 1
        for attempt in range(attempts):
            try:
                with urllib.request.urlopen(req, timeout=self.timeout_seconds) as resp:
                    status_code = getattr(resp, 'status', 200)
                    raw_body = resp.read().decode('utf-8')
                    if status_code >= 400:
                        raise WeatherProviderError(f'Weather provider returned HTTP {status_code}.')
                    parsed = json.loads(raw_body) if raw_body else None
                    if not isinstance(parsed, dict):
                        raise WeatherProviderError('Weather provider returned an invalid JSON payload.')
                    return parsed
            except urllib.error.HTTPError as exc:
                status_code = exc.code
                if status_code == 429:
                    logger.warning(
                        'OpenWeather rate limit (429) on /%s for grid %s.',
                        clean_endpoint,
                        grid_id,
                    )
                    raise WeatherRateLimitError('Weather provider rate limit exceeded.') from exc
                if status_code in self.RETRYABLE_HTTP_STATUSES and attempt < attempts - 1:
                    last_exc = exc
                    time.sleep(min(0.25 * (2 ** attempt), 1.0))
                    continue
                logger.warning(
                    'OpenWeather HTTP %s error on /%s for grid %s.',
                    status_code,
                    clean_endpoint,
                    grid_id,
                )
                raise WeatherProviderError(
                    f'Weather provider request failed with HTTP {status_code}.'
                ) from exc
            except (TimeoutError, socket.timeout) as exc:
                last_exc = exc
                if attempt < attempts - 1:
                    time.sleep(min(0.25 * (2 ** attempt), 1.0))
                    continue
                logger.warning(
                    'OpenWeather timeout on /%s for grid %s.',
                    clean_endpoint,
                    grid_id,
                )
                raise WeatherProviderError('Weather provider request timed out.') from exc
            except urllib.error.URLError as exc:
                last_exc = exc
                if attempt < attempts - 1:
                    time.sleep(min(0.25 * (2 ** attempt), 1.0))
                    continue
                logger.warning(
                    'OpenWeather network error on /%s for grid %s (%s).',
                    clean_endpoint,
                    grid_id,
                    type(exc.reason).__name__ if getattr(exc, 'reason', None) else 'URLError',
                )
                raise WeatherProviderError('Unable to reach weather provider.') from exc
            except json.JSONDecodeError as exc:
                logger.warning(
                    'OpenWeather malformed JSON on /%s for grid %s.',
                    clean_endpoint,
                    grid_id,
                )
                raise WeatherProviderError('Weather provider returned malformed JSON.') from exc

        raise WeatherProviderError('Weather provider request failed.') from last_exc

    def fetch_current_weather(self, lat_str: str, lon_str: str) -> dict[str, Any]:
        grid_id = build_grid_id(lat_str, lon_str)
        raw = self._request_json('weather', lat_str, lon_str, grid_id)
        return self.normalize_current_weather(raw)

    def fetch_five_day_forecast(
        self,
        lat_str: str,
        lon_str: str,
        *,
        fallback_tz_offset: int | None = None,
    ) -> dict[str, Any]:
        grid_id = build_grid_id(lat_str, lon_str)
        raw = self._request_json('forecast', lat_str, lon_str, grid_id)
        return self.normalize_forecast(raw, fallback_tz_offset=fallback_tz_offset)

    @staticmethod
    def normalize_current_weather(payload: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(payload, dict):
            raise WeatherProviderError('Current weather payload must be an object.')
        main = payload.get('main')
        if not isinstance(main, dict) or main.get('temp') is None:
            raise WeatherProviderError('Current weather payload missing temperature data.')

        weather_list = payload.get('weather')
        weather0 = weather_list[0] if isinstance(weather_list, list) and weather_list and isinstance(weather_list[0], dict) else {}
        wind = payload.get('wind') if isinstance(payload.get('wind'), dict) else {}
        rain = payload.get('rain') if isinstance(payload.get('rain'), dict) else {}
        clouds = payload.get('clouds') if isinstance(payload.get('clouds'), dict) else {}

        wind_ms = _safe_float(wind.get('speed'), decimals=2)
        wind_kmh = round(wind_ms * 3.6, 1) if wind_ms is not None else None
        raw_desc = weather0.get('description')
        description = str(raw_desc).strip().capitalize() if raw_desc else None
        raw_cond = weather0.get('main')
        condition = str(raw_cond).strip() if raw_cond else None
        city_name = str(payload.get('name')).strip() if payload.get('name') else None

        return {
            'fetched_at': datetime.now(dt_timezone.utc).isoformat(),
            'observed_at': _iso_from_unix(payload.get('dt')),
            'temperature_c': _safe_float(main.get('temp'), decimals=1),
            'feels_like_c': _safe_float(main.get('feels_like'), decimals=1),
            'temp_min_c': _safe_float(main.get('temp_min'), decimals=1),
            'temp_max_c': _safe_float(main.get('temp_max'), decimals=1),
            'humidity_pct': _safe_int(main.get('humidity')),
            'wind_speed_ms': wind_ms,
            'wind_speed_kmh': wind_kmh,
            'rain_1h_mm': _safe_float(rain.get('1h'), decimals=2),
            'rain_3h_mm': _safe_float(rain.get('3h'), decimals=2),
            'cloudiness_pct': _safe_int(clouds.get('all')),
            'condition': condition,
            'description': description,
            'icon': str(weather0.get('icon')).strip() if weather0.get('icon') else None,
            'city_name': city_name,
            'timezone_offset_seconds': _safe_int(payload.get('timezone')),
        }

    @staticmethod
    def normalize_forecast(
        payload: dict[str, Any],
        *,
        fallback_tz_offset: int | None = None,
    ) -> dict[str, Any]:
        if not isinstance(payload, dict) or not isinstance(payload.get('list'), list):
            raise WeatherProviderError('Forecast payload missing 3-hour forecast list.')

        city = payload.get('city') if isinstance(payload.get('city'), dict) else {}
        tz_offset = _safe_int(city.get('timezone'))
        if tz_offset is None:
            tz_offset = fallback_tz_offset if fallback_tz_offset is not None else DEFAULT_IST_OFFSET_SECONDS
        local_tz = dt_timezone(timedelta(seconds=tz_offset))

        slots: list[dict[str, Any]] = []
        grouped: dict[str, list[dict[str, Any]]] = {}

        for raw_slot in payload['list']:
            if not isinstance(raw_slot, dict):
                continue
            dt_val = raw_slot.get('dt')
            main = raw_slot.get('main') if isinstance(raw_slot.get('main'), dict) else {}
            if dt_val is None or main.get('temp') is None:
                continue

            try:
                utc_dt = datetime.fromtimestamp(float(dt_val), tz=dt_timezone.utc)
            except (TypeError, ValueError, OverflowError, OSError):
                continue

            local_dt = utc_dt.astimezone(local_tz)
            local_date = local_dt.date().isoformat()
            weather_list = raw_slot.get('weather')
            weather0 = (
                weather_list[0]
                if isinstance(weather_list, list) and weather_list and isinstance(weather_list[0], dict)
                else {}
            )
            wind = raw_slot.get('wind') if isinstance(raw_slot.get('wind'), dict) else {}
            rain = raw_slot.get('rain') if isinstance(raw_slot.get('rain'), dict) else {}

            pop_raw = raw_slot.get('pop')
            pop_pct = None
            if pop_raw is not None:
                try:
                    pop_pct = max(0, min(100, int(round(float(pop_raw) * 100))))
                except (TypeError, ValueError):
                    pop_pct = None

            wind_ms = _safe_float(wind.get('speed'), decimals=2)
            rain_3h = _safe_float(rain.get('3h'), decimals=2)
            raw_desc = weather0.get('description')
            raw_cond = weather0.get('main')

            slot_entry = {
                'timestamp_utc': utc_dt.isoformat(),
                'local_datetime': local_dt.strftime('%Y-%m-%d %H:%M'),
                'local_date': local_date,
                'local_hour': local_dt.hour,
                'temperature_c': _safe_float(main.get('temp'), decimals=1),
                'feels_like_c': _safe_float(main.get('feels_like'), decimals=1),
                'temp_min_c': _safe_float(main.get('temp_min') if main.get('temp_min') is not None else main.get('temp'), decimals=1),
                'temp_max_c': _safe_float(main.get('temp_max') if main.get('temp_max') is not None else main.get('temp'), decimals=1),
                'humidity_pct': _safe_int(main.get('humidity')),
                'wind_speed_ms': wind_ms,
                'wind_speed_kmh': round(wind_ms * 3.6, 1) if wind_ms is not None else None,
                'rain_probability_pct': pop_pct,
                'rain_3h_mm': rain_3h,
                'condition': str(raw_cond).strip() if raw_cond else None,
                'description': str(raw_desc).strip().capitalize() if raw_desc else None,
                'icon': str(weather0.get('icon')).strip() if weather0.get('icon') else None,
            }
            slots.append(slot_entry)
            grouped.setdefault(local_date, []).append(slot_entry)

        daily_forecast: list[dict[str, Any]] = []
        for day_date in sorted(grouped.keys())[:5]:
            day_slots = grouped[day_date]
            mins = [s['temp_min_c'] for s in day_slots if s['temp_min_c'] is not None]
            maxs = [s['temp_max_c'] for s in day_slots if s['temp_max_c'] is not None]
            pops = [s['rain_probability_pct'] for s in day_slots if s['rain_probability_pct'] is not None]
            rains = [s['rain_3h_mm'] for s in day_slots if s['rain_3h_mm'] is not None]
            humidities = [s['humidity_pct'] for s in day_slots if s['humidity_pct'] is not None]
            winds_ms = [s['wind_speed_ms'] for s in day_slots if s['wind_speed_ms'] is not None]

            rep_slot = min(
                day_slots,
                key=lambda s: (
                    0 if (s.get('icon') or '').endswith('d') else 1,
                    abs(int(s.get('local_hour', 12)) - 12),
                ),
            )
            max_wind_ms = max(winds_ms) if winds_ms else None

            daily_forecast.append(
                {
                    'date': day_date,
                    'temp_min_c': min(mins) if mins else None,
                    'temp_max_c': max(maxs) if maxs else None,
                    'condition': rep_slot.get('condition'),
                    'description': rep_slot.get('description'),
                    'icon': rep_slot.get('icon'),
                    'rain_probability_pct': max(pops) if pops else None,
                    'rain_volume_mm': round(sum(rains), 2) if rains else None,
                    'humidity_avg_pct': int(round(sum(humidities) / len(humidities))) if humidities else None,
                    'wind_speed_max_ms': max_wind_ms,
                    'wind_speed_max_kmh': round(max_wind_ms * 3.6, 1) if max_wind_ms is not None else None,
                    'slots_count': len(day_slots),
                }
            )

        city_name = str(city.get('name')).strip() if city.get('name') else None
        return {
            'fetched_at': datetime.now(dt_timezone.utc).isoformat(),
            'timezone_offset_seconds': tz_offset,
            'city_name': city_name,
            'daily': daily_forecast,
            'slots': slots,
        }
