from datetime import datetime, timezone as dt_timezone
from typing import Any

from django.conf import settings

DEFAULT_ADVISORY_THRESHOLDS: dict[str, float] = {
    'rain_probability_pct': 50.0,
    'rain_volume_3h_mm': 0.5,
    'heavy_rain_3h_mm': 15.0,
    'heavy_rain_daily_mm': 35.0,
    'high_temp_c': 36.0,
    'low_temp_c': 10.0,
    'strong_wind_ms': 10.0,
}


def get_advisory_thresholds() -> dict[str, float]:
    configured = getattr(settings, 'WEATHER_ADVISORY_THRESHOLDS', None)
    merged = dict(DEFAULT_ADVISORY_THRESHOLDS)
    if isinstance(configured, dict):
        for key, value in configured.items():
            if key in merged and value is not None:
                merged[key] = float(value)
    return merged


def _format_slot_window(slots: list[dict[str, Any]]) -> str:
    if not slots:
        return 'Upcoming 5-day forecast'
    first = slots[0].get('local_datetime') or slots[0].get('local_date') or ''
    last = slots[-1].get('local_datetime') or slots[-1].get('local_date') or ''
    if not first:
        return 'Upcoming 5-day forecast'
    if len(slots) == 1 or first == last:
        return f'{first} local'
    return f'{first} – {last} local'


def _stage_context_suffix(crop_stage: str | None, advisory_type: str) -> str:
    stage = (crop_stage or '').upper()
    if stage == 'NEAR_HARVEST':
        if advisory_type in ('rain_expected', 'heavy_rain_risk'):
            return ' Since this batch is near harvest, plan dry picking and covered storage windows.'
        if advisory_type == 'high_temperature':
            return ' With harvest approaching, consider early-morning picking to preserve freshness.'
        if advisory_type == 'strong_wind':
            return ' With crops near harvest, check exposed plants and temporary field covers.'
    elif stage == 'PLANTED':
        if advisory_type in ('rain_expected', 'heavy_rain_risk'):
            return ' For newly planted beds, inspect water runoff paths to avoid standing water.'
        if advisory_type == 'low_temperature':
            return ' Monitor young plantings closely during cool overnight hours.'
    return ''


class WeatherAdvisoryEngine:
    """
    Deterministic, rule-based general weather advisory generator for Farmket.
    Produces general informational field guidance strictly from observed/forecast
    weather values—never synthetic data, IMD warnings, disease predictions, or
    pesticide/fertilizer prescriptions.
    """

    SOURCE_NAME = 'farmket_advisory_engine'

    @classmethod
    def generate(
        cls,
        *,
        current: dict[str, Any] | None,
        forecast_daily: list[dict[str, Any]] | None,
        forecast_slots: list[dict[str, Any]] | None = None,
        crop_stage: str | None = None,
        thresholds: dict[str, float] | None = None,
        generated_at: str | None = None,
    ) -> list[dict[str, Any]]:
        cfg = thresholds if thresholds is not None else get_advisory_thresholds()
        now_iso = generated_at or datetime.now(dt_timezone.utc).isoformat()
        slots = list(forecast_slots or [])
        daily = list(forecast_daily or [])

        advisories: list[dict[str, Any]] = []

        # 1. Heavy rainfall risk vs moderate rain expected
        heavy_rain_slots = [
            s for s in slots
            if s.get('rain_3h_mm') is not None and float(s['rain_3h_mm']) >= cfg['heavy_rain_3h_mm']
        ]
        heavy_rain_days = [
            d for d in daily
            if d.get('rain_volume_mm') is not None and float(d['rain_volume_mm']) >= cfg['heavy_rain_daily_mm']
        ]
        rain_slots = [
            s for s in slots
            if (
                (s.get('rain_probability_pct') is not None and float(s['rain_probability_pct']) >= cfg['rain_probability_pct'])
                or (s.get('rain_3h_mm') is not None and float(s['rain_3h_mm']) >= cfg['rain_volume_3h_mm'])
            )
        ]
        rain_days = [
            d for d in daily
            if (
                (d.get('rain_probability_pct') is not None and float(d['rain_probability_pct']) >= cfg['rain_probability_pct'])
                or (d.get('rain_volume_mm') is not None and float(d['rain_volume_mm']) >= cfg['rain_volume_3h_mm'])
            )
        ]

        if heavy_rain_slots or heavy_rain_days:
            peak_3h = max((float(s['rain_3h_mm']) for s in heavy_rain_slots), default=0.0)
            peak_day = max((float(d['rain_volume_mm']) for d in heavy_rain_days), default=0.0)
            window = (
                _format_slot_window(heavy_rain_slots)
                if heavy_rain_slots
                else f"{heavy_rain_days[0]['date']} local"
            )
            detail_parts = []
            if peak_3h > 0:
                detail_parts.append(f'up to {peak_3h:.1f} mm in 3h')
            if peak_day > 0:
                detail_parts.append(f'up to {peak_day:.1f} mm daily total')
            metric_text = f" ({', '.join(detail_parts)})" if detail_parts else ''
            advisories.append(
                {
                    'advisory_type': 'heavy_rain_risk',
                    'severity': 'high',
                    'title': 'Heavy rainfall risk in forecast',
                    'description': (
                        f'Substantial rainfall{metric_text} is projected in the forecast. '
                        'Clear field drainage channels, secure harvested produce under cover, and plan outdoor farm work carefully.'
                        + _stage_context_suffix(crop_stage, 'heavy_rain_risk')
                    ),
                    'relevant_window': window,
                    'source': cls.SOURCE_NAME,
                    'generated_at': now_iso,
                    'is_alert': True,
                }
            )
        elif rain_slots or rain_days or (
            current and ((current.get('rain_1h_mm') or 0) > 0 or (current.get('rain_3h_mm') or 0) > 0)
        ):
            if rain_slots:
                window = _format_slot_window(rain_slots)
            elif rain_days:
                window = f"{rain_days[0]['date']} local"
            else:
                window = 'Current observation'
            max_pop = max(
                [int(s['rain_probability_pct']) for s in rain_slots if s.get('rain_probability_pct') is not None]
                + [int(d['rain_probability_pct']) for d in rain_days if d.get('rain_probability_pct') is not None],
                default=None,
            )
            pop_note = f' (up to {max_pop}% chance)' if max_pop is not None else ''
            advisories.append(
                {
                    'advisory_type': 'rain_expected',
                    'severity': 'medium',
                    'title': 'Rain expected in upcoming forecast',
                    'description': (
                        f'Rainfall is expected{pop_note}. '
                        'Check field drainage, review irrigation schedules, and plan outdoor operations accordingly.'
                        + _stage_context_suffix(crop_stage, 'rain_expected')
                    ),
                    'relevant_window': window,
                    'source': cls.SOURCE_NAME,
                    'generated_at': now_iso,
                    'is_alert': True,
                }
            )

        # 2. High temperature alert
        hot_slots = [
            s for s in slots
            if s.get('temperature_c') is not None and float(s['temperature_c']) >= cfg['high_temp_c']
        ]
        hot_days = [
            d for d in daily
            if d.get('temp_max_c') is not None and float(d['temp_max_c']) >= cfg['high_temp_c']
        ]
        current_hot = bool(
            current and current.get('temperature_c') is not None and float(current['temperature_c']) >= cfg['high_temp_c']
        )
        if hot_slots or hot_days or current_hot:
            peak_temp = max(
                [float(s['temperature_c']) for s in hot_slots]
                + [float(d['temp_max_c']) for d in hot_days]
                + ([float(current['temperature_c'])] if current_hot and current else []),
            )
            window = (
                _format_slot_window(hot_slots)
                if hot_slots
                else (f"{hot_days[0]['date']} local" if hot_days else 'Current observation')
            )
            advisories.append(
                {
                    'advisory_type': 'high_temperature',
                    'severity': 'high' if peak_temp >= cfg['high_temp_c'] + 4.0 else 'medium',
                    'title': 'High temperature conditions ahead',
                    'description': (
                        f'Temperatures may reach {peak_temp:.1f}°C. '
                        'Monitor soil moisture regularly and avoid unnecessary strenuous midday field work.'
                        + _stage_context_suffix(crop_stage, 'high_temperature')
                    ),
                    'relevant_window': window,
                    'source': cls.SOURCE_NAME,
                    'generated_at': now_iso,
                    'is_alert': True,
                }
            )

        # 3. Strong wind alert
        windy_slots = [
            s for s in slots
            if s.get('wind_speed_ms') is not None and float(s['wind_speed_ms']) >= cfg['strong_wind_ms']
        ]
        windy_days = [
            d for d in daily
            if d.get('wind_speed_max_ms') is not None and float(d['wind_speed_max_ms']) >= cfg['strong_wind_ms']
        ]
        current_windy = bool(
            current and current.get('wind_speed_ms') is not None and float(current['wind_speed_ms']) >= cfg['strong_wind_ms']
        )
        if windy_slots or windy_days or current_windy:
            peak_ms = max(
                [float(s['wind_speed_ms']) for s in windy_slots]
                + [float(d['wind_speed_max_ms']) for d in windy_days]
                + ([float(current['wind_speed_ms'])] if current_windy and current else []),
            )
            peak_kmh = peak_ms * 3.6
            window = (
                _format_slot_window(windy_slots)
                if windy_slots
                else (f"{windy_days[0]['date']} local" if windy_days else 'Current observation')
            )
            advisories.append(
                {
                    'advisory_type': 'strong_wind',
                    'severity': 'medium',
                    'title': 'Strong wind speeds expected',
                    'description': (
                        f'Winds up to {peak_kmh:.0f} km/h ({peak_ms:.1f} m/s) are forecast. '
                        'Secure temporary crop supports, shading nets, and loose equipment, and review outdoor tasks.'
                        + _stage_context_suffix(crop_stage, 'strong_wind')
                    ),
                    'relevant_window': window,
                    'source': cls.SOURCE_NAME,
                    'generated_at': now_iso,
                    'is_alert': True,
                }
            )

        # 4. Unusually low temperature alert
        cold_slots = [
            s for s in slots
            if s.get('temperature_c') is not None and float(s['temperature_c']) <= cfg['low_temp_c']
        ]
        cold_days = [
            d for d in daily
            if d.get('temp_min_c') is not None and float(d['temp_min_c']) <= cfg['low_temp_c']
        ]
        current_cold = bool(
            current and current.get('temperature_c') is not None and float(current['temperature_c']) <= cfg['low_temp_c']
        )
        if cold_slots or cold_days or current_cold:
            min_temp = min(
                [float(s['temperature_c']) for s in cold_slots]
                + [float(d['temp_min_c']) for d in cold_days]
                + ([float(current['temperature_c'])] if current_cold and current else []),
            )
            window = (
                _format_slot_window(cold_slots)
                if cold_slots
                else (f"{cold_days[0]['date']} local" if cold_days else 'Current observation')
            )
            advisories.append(
                {
                    'advisory_type': 'low_temperature',
                    'severity': 'medium' if min_temp <= cfg['low_temp_c'] - 4.0 else 'low',
                    'title': 'Low temperature window ahead',
                    'description': (
                        f'Temperatures may dip to {min_temp:.1f}°C. '
                        'Monitor temperature-sensitive crops and local microclimate conditions.'
                        + _stage_context_suffix(crop_stage, 'low_temperature')
                    ),
                    'relevant_window': window,
                    'source': cls.SOURCE_NAME,
                    'generated_at': now_iso,
                    'is_alert': True,
                }
            )

        # 5. Calm / no significant weather alert fallback
        if not advisories:
            window = (
                f"{daily[0]['date']} – {daily[-1]['date']} local"
                if len(daily) >= 2
                else (f"{daily[0]['date']} local" if daily else 'Upcoming 5-day forecast')
            )
            advisories.append(
                {
                    'advisory_type': 'no_significant_alert',
                    'severity': 'info',
                    'title': 'No significant weather alert',
                    'description': (
                        'Forecast conditions stay within normal operating thresholds for temperature, wind, and rainfall.'
                    ),
                    'relevant_window': window,
                    'source': cls.SOURCE_NAME,
                    'generated_at': now_iso,
                    'is_alert': False,
                }
            )

        return advisories
