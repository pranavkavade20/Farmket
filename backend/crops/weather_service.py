import logging
import threading
from datetime import datetime, timezone as dt_timezone
from typing import Any

from django.conf import settings
from django.core.cache import cache

from .advisory_engine import WeatherAdvisoryEngine
from .weather_adapter import (
    WeatherAdvisoryAdapter,
    WeatherConfigurationError,
    WeatherProviderError,
    WeatherRateLimitError,
    build_grid_id,
    round_coordinates,
)

logger = logging.getLogger(__name__)

_GRID_LOCKS_GUARD = threading.Lock()
_GRID_LOCKS: dict[str, threading.Lock] = {}

WEATHER_ADVISORY_DISCLAIMER = (
    'General informational weather advisory derived from OpenWeather forecast data '
    'and Farmket threshold rules. Not an official IMD warning or crop-specific agronomic prescription.'
)


def _get_grid_lock(grid_key: str) -> threading.Lock:
    with _GRID_LOCKS_GUARD:
        lock = _GRID_LOCKS.get(grid_key)
        if lock is None:
            if len(_GRID_LOCKS) > 512:
                _GRID_LOCKS.clear()
            lock = threading.Lock()
            _GRID_LOCKS[grid_key] = lock
        return lock


def _safe_cache_get(key: str) -> Any:
    try:
        return cache.get(key)
    except Exception as exc:
        logger.warning('Weather cache read failed (%s).', type(exc).__name__)
        return None


def _safe_cache_set(key: str, value: Any, timeout: int) -> None:
    try:
        cache.set(key, value, timeout=timeout)
    except Exception as exc:
        logger.warning('Weather cache write failed (%s).', type(exc).__name__)


def _build_cache_keys(lat_str: str, lon_str: str) -> dict[str, str]:
    coord_segment = f'{lat_str}:{lon_str}'
    return {
        'current': f'weather:v1:current:{coord_segment}',
        'forecast': f'weather:v1:forecast:{coord_segment}',
        'current_stale': f'weather:v1:current_stale:{coord_segment}',
        'forecast_stale': f'weather:v1:forecast_stale:{coord_segment}',
    }


def _resolve_location_label(farmer_profile, current: dict[str, Any] | None, forecast: dict[str, Any] | None) -> str:
    profile_loc = (getattr(farmer_profile, 'location', '') or '').strip() if farmer_profile else ''
    if profile_loc:
        return profile_loc
    city_name = (current or {}).get('city_name') or (forecast or {}).get('city_name')
    if city_name:
        return f'{city_name} area'
    return 'Saved farm area'


def _base_payload(
    *,
    status_value: str,
    configured: bool,
    location_available: bool,
    crop,
    location_label: str,
    timezone_offset_seconds: int | None = None,
    retrieved_at: str | None = None,
    forecast_updated_at: str | None = None,
    current: dict[str, Any] | None = None,
    forecast_daily: list[dict[str, Any]] | None = None,
    advisories: list[dict[str, Any]] | None = None,
    current_hit: bool = False,
    forecast_hit: bool = False,
    is_stale: bool = False,
    stale_reason: str | None = None,
    source_label: str = 'unavailable',
    message: str | None = None,
) -> dict[str, Any]:
    current_ttl = int(getattr(settings, 'WEATHER_CURRENT_CACHE_TTL', 1800))
    forecast_ttl = int(getattr(settings, 'WEATHER_FORECAST_CACHE_TTL', 10800))
    crop_name = crop.product.name if getattr(crop, 'product', None) else 'Crop Batch'

    clean_current = None
    if current:
        clean_current = {
            k: v
            for k, v in current.items()
            if k not in ('city_name', 'timezone_offset_seconds', 'fetched_at')
        }

    return {
        'status': status_value,
        'provider': WeatherAdvisoryAdapter.PROVIDER_NAME,
        'configured': configured,
        'location_available': location_available,
        'crop': {
            'id': crop.id,
            'name': crop_name,
            'stage': crop.stage,
            'expected_harvest_date': (
                crop.expected_harvest_date.isoformat() if crop.expected_harvest_date else None
            ),
        },
        'location': {
            'label': location_label,
            'timezone_offset_seconds': timezone_offset_seconds,
        },
        'retrieved_at': retrieved_at or datetime.now(dt_timezone.utc).isoformat(),
        'forecast_updated_at': forecast_updated_at,
        'current': clean_current,
        'forecast': forecast_daily or [],
        'advisories': advisories or [],
        'cache': {
            'current_hit': current_hit,
            'forecast_hit': forecast_hit,
            'current_ttl_seconds': current_ttl,
            'forecast_ttl_seconds': forecast_ttl,
            'is_stale': is_stale,
            'stale_reason': stale_reason,
            'source_label': source_label,
        },
        'disclaimer': WEATHER_ADVISORY_DISCLAIMER,
        'message': message,
    }


def get_weather_advisory_for_crop(
    crop,
    *,
    force_refresh: bool = False,
    adapter: WeatherAdvisoryAdapter | None = None,
) -> tuple[dict[str, Any], int]:
    """
    Retrieve privacy-preserving, cached weather conditions, 5-day forecast, and
    Farmket advisories for a farmer's CropGrowth using FarmerProfile coordinates.
    Returns (payload_dict, http_status_code).
    """
    weather_adapter = adapter or WeatherAdvisoryAdapter()
    farmer_profile = getattr(crop.farmer, 'farmer_profile', None)
    location_label = _resolve_location_label(farmer_profile, None, None)

    lat = getattr(farmer_profile, 'latitude', None) if farmer_profile else None
    lon = getattr(farmer_profile, 'longitude', None) if farmer_profile else None
    if lat is None or lon is None:
        return (
            _base_payload(
                status_value='location_unavailable',
                configured=weather_adapter.is_configured(),
                location_available=False,
                crop=crop,
                location_label=location_label,
                source_label='unavailable',
                message='Save your farm latitude and longitude in your Farmer Profile to view local weather advisories.',
            ),
            200,
        )

    try:
        lat_str, lon_str = round_coordinates(lat, lon)
    except ValueError:
        return (
            _base_payload(
                status_value='location_unavailable',
                configured=weather_adapter.is_configured(),
                location_available=False,
                crop=crop,
                location_label=location_label,
                source_label='unavailable',
                message='Saved farm coordinates are invalid. Update your Farmer Profile location.',
            ),
            200,
        )

    if not weather_adapter.is_configured():
        return (
            _base_payload(
                status_value='not_configured',
                configured=False,
                location_available=True,
                crop=crop,
                location_label=location_label,
                source_label='unavailable',
                message='Weather advisory is not configured on this server.',
            ),
            503,
        )

    keys = _build_cache_keys(lat_str, lon_str)
    grid_id = build_grid_id(lat_str, lon_str)
    current_ttl = int(getattr(settings, 'WEATHER_CURRENT_CACHE_TTL', 1800))
    forecast_ttl = int(getattr(settings, 'WEATHER_FORECAST_CACHE_TTL', 10800))
    stale_ttl = int(getattr(settings, 'WEATHER_STALE_CACHE_TTL', 86400))

    grid_lock = _get_grid_lock(grid_id)
    with grid_lock:
        current_data = None if force_refresh else _safe_cache_get(keys['current'])
        forecast_data = None if force_refresh else _safe_cache_get(keys['forecast'])
        current_hit = current_data is not None
        forecast_hit = forecast_data is not None

        stale_reason: str | None = None
        provider_error_status: str | None = None
        provider_error_message: str | None = None

        if current_data is None:
            try:
                current_data = weather_adapter.fetch_current_weather(lat_str, lon_str)
                _safe_cache_set(keys['current'], current_data, timeout=current_ttl)
                _safe_cache_set(keys['current_stale'], current_data, timeout=stale_ttl)
            except WeatherConfigurationError as exc:
                return (
                    _base_payload(
                        status_value='not_configured',
                        configured=False,
                        location_available=True,
                        crop=crop,
                        location_label=location_label,
                        source_label='unavailable',
                        message=str(exc),
                    ),
                    503,
                )
            except WeatherRateLimitError:
                provider_error_status = 'rate_limited'
                provider_error_message = 'Weather provider rate limit reached. Please retry shortly.'
                stale_current = _safe_cache_get(keys['current_stale'])
                if stale_current is not None:
                    current_data = stale_current
                    stale_reason = 'rate_limited'
            except WeatherProviderError:
                provider_error_status = 'provider_unavailable'
                provider_error_message = 'Weather provider is temporarily unavailable. Please try again shortly.'
                stale_current = _safe_cache_get(keys['current_stale'])
                if stale_current is not None:
                    current_data = stale_current
                    stale_reason = 'provider_unavailable'

        if forecast_data is None and (current_data is not None or provider_error_status is None):
            fallback_tz = (current_data or {}).get('timezone_offset_seconds')
            try:
                forecast_data = weather_adapter.fetch_five_day_forecast(
                    lat_str,
                    lon_str,
                    fallback_tz_offset=fallback_tz,
                )
                _safe_cache_set(keys['forecast'], forecast_data, timeout=forecast_ttl)
                _safe_cache_set(keys['forecast_stale'], forecast_data, timeout=stale_ttl)
            except WeatherConfigurationError as exc:
                return (
                    _base_payload(
                        status_value='not_configured',
                        configured=False,
                        location_available=True,
                        crop=crop,
                        location_label=location_label,
                        source_label='unavailable',
                        message=str(exc),
                    ),
                    503,
                )
            except WeatherRateLimitError:
                provider_error_status = provider_error_status or 'rate_limited'
                provider_error_message = provider_error_message or 'Weather provider rate limit reached. Please retry shortly.'
                stale_forecast = _safe_cache_get(keys['forecast_stale'])
                if stale_forecast is not None:
                    forecast_data = stale_forecast
                    stale_reason = stale_reason or 'rate_limited'
            except WeatherProviderError:
                provider_error_status = provider_error_status or 'provider_unavailable'
                provider_error_message = provider_error_message or 'Weather provider is temporarily unavailable. Please try again shortly.'
                stale_forecast = _safe_cache_get(keys['forecast_stale'])
                if stale_forecast is not None:
                    forecast_data = stale_forecast
                    stale_reason = stale_reason or 'provider_unavailable'

        if current_data is None and forecast_data is None:
            return (
                _base_payload(
                    status_value=provider_error_status or 'provider_unavailable',
                    configured=True,
                    location_available=True,
                    crop=crop,
                    location_label=location_label,
                    source_label='unavailable',
                    message=provider_error_message or 'Weather provider is temporarily unavailable.',
                ),
                503,
            )

        if forecast_data is None:
            stale_forecast = _safe_cache_get(keys['forecast_stale'])
            if stale_forecast is not None:
                forecast_data = stale_forecast
                stale_reason = stale_reason or provider_error_status or 'provider_unavailable'

        if current_data is None:
            stale_current = _safe_cache_get(keys['current_stale'])
            if stale_current is not None:
                current_data = stale_current
                stale_reason = stale_reason or provider_error_status or 'provider_unavailable'

        is_stale = stale_reason is not None or (
            provider_error_status is not None and (current_data is None or forecast_data is None)
        )
        if is_stale and not stale_reason:
            stale_reason = provider_error_status or 'partial_data'

        daily_list = (forecast_data or {}).get('daily', [])
        slots_list = (forecast_data or {}).get('slots', [])
        advisories = WeatherAdvisoryEngine.generate(
            current=current_data,
            forecast_daily=daily_list,
            forecast_slots=slots_list,
            crop_stage=crop.stage,
        )

        resolved_label = _resolve_location_label(farmer_profile, current_data, forecast_data)
        tz_offset = (
            (forecast_data or {}).get('timezone_offset_seconds')
            if (forecast_data or {}).get('timezone_offset_seconds') is not None
            else (current_data or {}).get('timezone_offset_seconds')
        )
        retrieved_at = (current_data or {}).get('fetched_at') or (forecast_data or {}).get('fetched_at')
        forecast_updated_at = (forecast_data or {}).get('fetched_at')

        if is_stale:
            source_label = 'stale_cache'
            status_value = 'stale'
            message = provider_error_message or 'Showing previously cached weather while live refresh failed.'
        elif current_hit and forecast_hit:
            source_label = 'redis_cache'
            status_value = 'ok'
            message = None
        else:
            source_label = 'live_api'
            status_value = 'ok'
            message = None

        return (
            _base_payload(
                status_value=status_value,
                configured=True,
                location_available=True,
                crop=crop,
                location_label=resolved_label,
                timezone_offset_seconds=tz_offset,
                retrieved_at=retrieved_at,
                forecast_updated_at=forecast_updated_at,
                current=current_data,
                forecast_daily=daily_list,
                advisories=advisories,
                current_hit=current_hit,
                forecast_hit=forecast_hit,
                is_stale=is_stale,
                stale_reason=stale_reason,
                source_label=source_label,
                message=message,
            ),
            200,
        )
