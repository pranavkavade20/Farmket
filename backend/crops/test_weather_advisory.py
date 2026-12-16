import io
import json
import urllib.error
from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import FarmerProfile
from crops.advisory_engine import WeatherAdvisoryEngine
from crops.models import CropGrowth
from crops.weather_adapter import WeatherAdvisoryAdapter, round_coordinates
from farmket.logging_filters import redact_sensitive_tokens
from products.models import Category, Product

User = get_user_model()


def _sample_current_payload(
    *,
    temp=29.4,
    feels_like=31.0,
    humidity=64,
    wind_speed=4.2,
    rain_1h=None,
    condition='Clouds',
    description='scattered clouds',
    icon='03d',
):
    payload = {
        'dt': 1797396000,
        'timezone': 19800,
        'name': 'Kolhapur',
        'weather': [{'main': condition, 'description': description, 'icon': icon}],
        'main': {
            'temp': temp,
            'feels_like': feels_like,
            'temp_min': temp - 1.5,
            'temp_max': temp + 1.5,
            'humidity': humidity,
        },
        'wind': {'speed': wind_speed},
        'clouds': {'all': 40},
    }
    if rain_1h is not None:
        payload['rain'] = {'1h': rain_1h}
    return payload


def _sample_forecast_payload(*, slots=None):
    if slots is None:
        base_dt = 1797400800  # 2026-12-16 06:00 UTC (11:30 IST)
        slots = []
        for day_idx in range(5):
            for hour_step in (0, 1):
                slot_dt = base_dt + day_idx * 86400 + hour_step * 10800
                entry = {
                    'dt': slot_dt,
                    'main': {
                        'temp': 28.0 + day_idx,
                        'feels_like': 29.0 + day_idx,
                        'temp_min': 21.0 + day_idx,
                        'temp_max': 30.0 + day_idx,
                        'humidity': 60,
                    },
                    'weather': [{'main': 'Clear', 'description': 'clear sky', 'icon': '01d'}],
                    'wind': {'speed': 3.5},
                    'pop': 0.1,
                }
                if day_idx == 1 and hour_step == 1:
                    entry['weather'] = [{'main': 'Rain', 'description': 'light rain', 'icon': '10d'}]
                    entry['pop'] = 0.75
                    entry['rain'] = {'3h': 4.2}
                slots.append(entry)
    return {
        'city': {'name': 'Kolhapur', 'timezone': 19800},
        'list': slots,
    }


class _FakeUrlopenResponse:
    def __init__(self, payload: dict, status_code: int = 200):
        self._body = json.dumps(payload).encode('utf-8')
        self.status = status_code

    def read(self):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        return False


class WeatherAdapterAndAdvisoryUnitTests(TestCase):
    def test_coordinate_rounding_and_token_redaction(self):
        lat_str, lon_str = round_coordinates(Decimal('16.704921'), Decimal('74.246819'), decimals=2)
        self.assertEqual(lat_str, '16.70')
        self.assertEqual(lon_str, '74.25')

        redacted = redact_sensitive_tokens(
            'GET https://api.openweathermap.org/data/2.5/weather?lat=16.70&lon=74.25&appid=secret123&units=metric'
        )
        self.assertNotIn('secret123', redacted)
        self.assertIn('appid=[REDACTED]', redacted)

    def test_current_and_forecast_normalization_handles_missing_fields(self):
        current = WeatherAdvisoryAdapter.normalize_current_weather(
            {
                'dt': 1797396000,
                'main': {'temp': 27.64},
                'weather': [],
            }
        )
        self.assertEqual(current['temperature_c'], 27.6)
        self.assertIsNone(current['feels_like_c'])
        self.assertIsNone(current['rain_1h_mm'])
        self.assertIsNone(current['wind_speed_ms'])
        self.assertIsNone(current['condition'])

        forecast = WeatherAdvisoryAdapter.normalize_forecast(
            {
                'city': {'name': 'Pune', 'timezone': 19800},
                'list': [
                    {
                        'dt': 1797400800,
                        'main': {'temp': 24.5},
                        'weather': [{'main': 'Clouds', 'description': 'few clouds', 'icon': '02d'}],
                    },
                    {
                        'dt': 1797487200,
                        'main': {'temp': 26.2, 'temp_min': 20.1, 'temp_max': 29.8, 'humidity': 72},
                        'weather': [{'main': 'Rain', 'description': 'moderate rain', 'icon': '10d'}],
                        'wind': {'speed': 5.0},
                        'pop': 0.8,
                        'rain': {'3h': 6.5},
                    },
                ],
            }
        )
        self.assertEqual(len(forecast['daily']), 2)
        day1, day2 = forecast['daily']
        self.assertIsNone(day1['rain_probability_pct'])
        self.assertIsNone(day1['rain_volume_mm'])
        self.assertEqual(day2['rain_probability_pct'], 80)
        self.assertEqual(day2['rain_volume_mm'], 6.5)
        self.assertEqual(day2['wind_speed_max_kmh'], 18.0)

    def test_advisory_engine_generates_deterministic_alerts_and_calm_state(self):
        rain_advs = WeatherAdvisoryEngine.generate(
            current=_sample_current_payload(),
            forecast_daily=[{'date': '2026-12-17', 'rain_probability_pct': 70, 'rain_volume_mm': 5.0}],
            forecast_slots=[
                {
                    'local_datetime': '2026-12-17 15:00',
                    'local_date': '2026-12-17',
                    'temperature_c': 27.0,
                    'wind_speed_ms': 3.0,
                    'rain_probability_pct': 70,
                    'rain_3h_mm': 5.0,
                }
            ],
            crop_stage='NEAR_HARVEST',
        )
        self.assertEqual(rain_advs[0]['advisory_type'], 'rain_expected')
        self.assertEqual(rain_advs[0]['severity'], 'medium')
        self.assertIn('near harvest', rain_advs[0]['description'].lower())
        self.assertNotIn('imd', rain_advs[0]['title'].lower())

        heavy_advs = WeatherAdvisoryEngine.generate(
            current=_sample_current_payload(),
            forecast_daily=[{'date': '2026-12-18', 'rain_probability_pct': 95, 'rain_volume_mm': 42.0}],
            forecast_slots=[
                {
                    'local_datetime': '2026-12-18 18:00',
                    'local_date': '2026-12-18',
                    'temperature_c': 39.2,
                    'wind_speed_ms': 12.5,
                    'rain_probability_pct': 95,
                    'rain_3h_mm': 22.0,
                }
            ],
        )
        types = {a['advisory_type'] for a in heavy_advs}
        self.assertEqual(types, {'heavy_rain_risk', 'high_temperature', 'strong_wind'})

        calm_advs = WeatherAdvisoryEngine.generate(
            current=_sample_current_payload(temp=24.0, wind_speed=2.0),
            forecast_daily=[
                {
                    'date': '2026-12-19',
                    'temp_min_c': 16.0,
                    'temp_max_c': 28.0,
                    'rain_probability_pct': 10,
                    'rain_volume_mm': None,
                    'wind_speed_max_ms': 3.0,
                }
            ],
            forecast_slots=[
                {
                    'local_datetime': '2026-12-19 12:00',
                    'local_date': '2026-12-19',
                    'temperature_c': 25.0,
                    'wind_speed_ms': 3.0,
                    'rain_probability_pct': 10,
                    'rain_3h_mm': None,
                }
            ],
        )
        self.assertEqual(len(calm_advs), 1)
        self.assertEqual(calm_advs[0]['advisory_type'], 'no_significant_alert')
        self.assertFalse(calm_advs[0]['is_alert'])

        cold_advs = WeatherAdvisoryEngine.generate(
            current=_sample_current_payload(temp=14.0),
            forecast_daily=[{'date': '2026-12-20', 'temp_min_c': 7.5, 'temp_max_c': 18.0}],
            forecast_slots=[
                {
                    'local_datetime': '2026-12-20 06:00',
                    'local_date': '2026-12-20',
                    'temperature_c': 7.5,
                    'wind_speed_ms': 2.0,
                    'rain_probability_pct': 0,
                    'rain_3h_mm': None,
                }
            ],
            crop_stage='PLANTED',
        )
        self.assertEqual(len(cold_advs), 1)
        self.assertEqual(cold_advs[0]['advisory_type'], 'low_temperature')
        self.assertIn('young plantings', cold_advs[0]['description'].lower())


@override_settings(
    OPENWEATHER_API_KEY='test-openweather-key-secret',
    OPENWEATHER_BASE_URL='https://api.openweathermap.org/data/2.5',
    OPENWEATHER_ENABLED=True,
    OPENWEATHER_MAX_RETRIES=1,
    WEATHER_COORDINATE_DECIMALS=2,
)
class CropWeatherAdvisoryEndpointTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.farmer1 = User.objects.create_user(
            username='wth_farmer1',
            email='wth_farmer1@example.com',
            password='Password123!',
            first_name='Ramesh',
            last_name='Patil',
            user_type='farmer',
            gender='male',
        )
        self.farmer1_profile = FarmerProfile.objects.create(
            user=self.farmer1,
            farm_name='Green Valley',
            farm_size=Decimal('5.00'),
            location='Kolhapur, Maharashtra',
            latitude=Decimal('16.704921'),
            longitude=Decimal('74.243819'),
        )
        self.farmer2 = User.objects.create_user(
            username='wth_farmer2',
            email='wth_farmer2@example.com',
            password='Password123!',
            first_name='Sita',
            last_name='Desai',
            user_type='farmer',
            gender='female',
        )
        FarmerProfile.objects.create(
            user=self.farmer2,
            farm_name='Sahyadri Orchards',
            farm_size=Decimal('4.00'),
            location='Kolhapur West',
            latitude=Decimal('16.701111'),
            longitude=Decimal('74.244444'),
        )
        self.buyer = User.objects.create_user(
            username='wth_buyer',
            email='wth_buyer@example.com',
            password='Password123!',
            first_name='Anita',
            last_name='Kulkarni',
            user_type='buyer',
            gender='female',
        )
        self.admin = User.objects.create_user(
            username='wth_admin',
            email='wth_admin@example.com',
            password='Password123!',
            first_name='Admin',
            last_name='User',
            user_type='admin',
            gender='others',
            is_staff=True,
        )
        cat = Category.objects.create(name='Vegetables', slug='vegetables')
        prod1 = Product.objects.create(
            farmer=self.farmer1,
            category=cat,
            name='Kolhapur Tomatoes',
            description='Fresh',
            price='40.00',
            stock_quantity=10,
        )
        prod2 = Product.objects.create(
            farmer=self.farmer1,
            category=cat,
            name='Kolhapur Spinach',
            description='Fresh',
            price='25.00',
            stock_quantity=10,
        )
        prod_f2 = Product.objects.create(
            farmer=self.farmer2,
            category=cat,
            name='Alphonso Mango',
            description='Fresh',
            price='180.00',
            stock_quantity=10,
        )
        self.crop1 = CropGrowth.objects.create(
            farmer=self.farmer1,
            product=prod1,
            sowing_date=date.today() - timedelta(days=30),
            expected_harvest_date=date.today() + timedelta(days=10),
            expected_quantity=Decimal('100.00'),
            available_quantity=Decimal('80.00'),
            stage='GROWING',
        )
        self.crop1_second = CropGrowth.objects.create(
            farmer=self.farmer1,
            product=prod2,
            sowing_date=date.today() - timedelta(days=15),
            expected_harvest_date=date.today() + timedelta(days=20),
            expected_quantity=Decimal('50.00'),
            available_quantity=Decimal('50.00'),
            stage='PLANTED',
        )
        self.crop2 = CropGrowth.objects.create(
            farmer=self.farmer2,
            product=prod_f2,
            sowing_date=date.today() - timedelta(days=20),
            expected_harvest_date=date.today() + timedelta(days=15),
            expected_quantity=Decimal('60.00'),
            available_quantity=Decimal('60.00'),
            stage='NEAR_HARVEST',
        )

    def tearDown(self):
        cache.clear()

    def test_authorization_enforces_farmer_owner_only(self):
        url = f'/api/crops/{self.crop1.id}/weather-advisory/'

        # Unauthenticated
        res_anon = self.client.get(url)
        self.assertEqual(res_anon.status_code, status.HTTP_401_UNAUTHORIZED)

        # Buyer denied
        self.client.force_authenticate(user=self.buyer)
        res_buyer = self.client.get(url)
        self.assertEqual(res_buyer.status_code, status.HTTP_403_FORBIDDEN)

        # Admin denied
        self.client.force_authenticate(user=self.admin)
        res_admin = self.client.get(url)
        self.assertEqual(res_admin.status_code, status.HTTP_403_FORBIDDEN)

        # Cross-farmer denied
        self.client.force_authenticate(user=self.farmer2)
        res_cross = self.client.get(url)
        self.assertEqual(res_cross.status_code, status.HTTP_403_FORBIDDEN)

    @patch('crops.weather_adapter.urllib.request.urlopen')
    def test_rounded_coords_privacy_shared_cache_and_no_raw_coords_or_key_in_response_or_logs(
        self, mock_urlopen
    ):
        requested_urls = []

        def _fake_urlopen(req, timeout=5.0):
            requested_urls.append(req.full_url)
            if '/weather?' in req.full_url:
                return _FakeUrlopenResponse(_sample_current_payload(rain_1h=1.2))
            return _FakeUrlopenResponse(_sample_forecast_payload())

        mock_urlopen.side_effect = _fake_urlopen

        self.client.force_authenticate(user=self.farmer1)
        with self.assertLogs('crops', level='DEBUG') if False else self.assertNoLogs('crops', level='ERROR'):
            res1 = self.client.get(f'/api/crops/{self.crop1.id}/weather-advisory/')

        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertEqual(res1.data['status'], 'ok')
        self.assertEqual(res1.data['provider'], 'openweather')
        self.assertEqual(res1.data['location']['label'], 'Kolhapur, Maharashtra')
        self.assertEqual(len(res1.data['forecast']), 5)
        self.assertFalse(res1.data['cache']['current_hit'])
        self.assertFalse(res1.data['cache']['forecast_hit'])

        # Verify OpenWeather received rounded 2-decimal coordinates only, never raw 16.704921 / 74.243819
        self.assertEqual(len(requested_urls), 2)
        for req_url in requested_urls:
            self.assertIn('lat=16.70', req_url)
            self.assertIn('lon=74.24', req_url)
            self.assertIn('units=metric', req_url)
            self.assertNotIn('16.704921', req_url)
            self.assertNotIn('74.243819', req_url)
            self.assertNotIn('onecall', req_url)

        # Verify shared cache entries exist strictly under rounded coordinate keys (no user/crop IDs)
        self.assertIsNotNone(cache.get('weather:v1:current:16.70:74.24'))
        self.assertIsNotNone(cache.get('weather:v1:forecast:16.70:74.24'))
        self.assertEqual(res1.data['cache']['current_ttl_seconds'], 1800)
        self.assertEqual(res1.data['cache']['forecast_ttl_seconds'], 10800)

        # Verify response contains NO raw coordinates and NO API key
        serialized = json.dumps(res1.data)
        self.assertNotIn('16.704921', serialized)
        self.assertNotIn('74.243819', serialized)
        self.assertNotIn('latitude', serialized)
        self.assertNotIn('longitude', serialized)
        self.assertNotIn('test-openweather-key-secret', serialized)

        # Second crop of same farmer hits shared cache without external HTTP calls
        res2 = self.client.get(f'/api/crops/{self.crop1_second.id}/weather-advisory/')
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertTrue(res2.data['cache']['current_hit'])
        self.assertTrue(res2.data['cache']['forecast_hit'])
        self.assertEqual(mock_urlopen.call_count, 2)

        # Second farmer in the same rounded grid (16.701111, 74.244444 -> 16.70, 74.24) ALSO shares cache!
        self.client.force_authenticate(user=self.farmer2)
        res3 = self.client.get(f'/api/crops/{self.crop2.id}/weather-advisory/')
        self.assertEqual(res3.status_code, status.HTTP_200_OK)
        self.assertTrue(res3.data['cache']['current_hit'])
        self.assertTrue(res3.data['cache']['forecast_hit'])
        self.assertEqual(mock_urlopen.call_count, 2)

        # Manual refresh bypasses fresh cache
        res_refresh = self.client.get(f'/api/crops/{self.crop2.id}/weather-advisory/?refresh=true')
        self.assertEqual(res_refresh.status_code, status.HTTP_200_OK)
        self.assertEqual(mock_urlopen.call_count, 4)

    @override_settings(OPENWEATHER_API_KEY='', OPENWEATHER_ENABLED=False)
    def test_not_configured_returns_503_structured_state(self):
        self.client.force_authenticate(user=self.farmer1)
        res = self.client.get(f'/api/crops/{self.crop1.id}/weather-advisory/')
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(res.data['status'], 'not_configured')
        self.assertFalse(res.data['configured'])
        self.assertIsNone(res.data['current'])

    def test_missing_farmer_coordinates_returns_location_unavailable(self):
        self.farmer1_profile.latitude = None
        self.farmer1_profile.longitude = None
        self.farmer1_profile.save(update_fields=['latitude', 'longitude'])

        self.client.force_authenticate(user=self.farmer1)
        res = self.client.get(f'/api/crops/{self.crop1.id}/weather-advisory/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['status'], 'location_unavailable')
        self.assertFalse(res.data['location_available'])

    @patch('crops.weather_adapter.time.sleep', return_value=None)
    @patch('crops.weather_adapter.urllib.request.urlopen')
    def test_provider_timeout_and_http_errors_and_stale_fallback(self, mock_urlopen, _mock_sleep):
        self.client.force_authenticate(user=self.farmer1)

        # 1. Timeout with empty cache -> 503 provider_unavailable & no raw coords/key in logs
        mock_urlopen.side_effect = TimeoutError('timed out')
        with self.assertLogs('crops.weather_adapter', level='WARNING') as cm:
            res_timeout = self.client.get(f'/api/crops/{self.crop1.id}/weather-advisory/')
        self.assertEqual(res_timeout.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(res_timeout.data['status'], 'provider_unavailable')
        joined_logs = '\n'.join(cm.output)
        self.assertNotIn('16.704921', joined_logs)
        self.assertNotIn('74.243819', joined_logs)
        self.assertNotIn('test-openweather-key-secret', joined_logs)

        # 2. HTTP 429 rate limit -> 503 rate_limited without retry
        mock_urlopen.reset_mock()
        mock_urlopen.side_effect = urllib.error.HTTPError(
            url='https://api.openweathermap.org/data/2.5/weather',
            code=429,
            msg='Too Many Requests',
            hdrs=None,
            fp=io.BytesIO(b'{}'),
        )
        res_429 = self.client.get(f'/api/crops/{self.crop1.id}/weather-advisory/')
        self.assertEqual(res_429.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(res_429.data['status'], 'rate_limited')
        self.assertEqual(mock_urlopen.call_count, 1)

        # 3. Populate cache then fail on manual refresh -> serves stale cache gracefully
        mock_urlopen.side_effect = lambda req, timeout=5.0: (
            _FakeUrlopenResponse(_sample_current_payload())
            if '/weather?' in req.full_url
            else _FakeUrlopenResponse(_sample_forecast_payload())
        )
        res_ok = self.client.get(f'/api/crops/{self.crop1.id}/weather-advisory/')
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)

        mock_urlopen.side_effect = urllib.error.HTTPError(
            url='https://api.openweathermap.org/data/2.5/weather',
            code=503,
            msg='Service Unavailable',
            hdrs=None,
            fp=io.BytesIO(b'{}'),
        )
        res_stale = self.client.get(f'/api/crops/{self.crop1.id}/weather-advisory/?refresh=true')
        self.assertEqual(res_stale.status_code, status.HTTP_200_OK)
        self.assertEqual(res_stale.data['status'], 'stale')
        self.assertTrue(res_stale.data['cache']['is_stale'])
        self.assertIsNotNone(res_stale.data['current'])
        self.assertEqual(len(res_stale.data['forecast']), 5)
