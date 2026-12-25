import os
import sys
from datetime import timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path

from celery.schedules import crontab
from corsheaders.defaults import default_headers
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv
from farmket.observability import init_sentry
from farmket.storage_backends import get_private_media_s3_options

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables
load_dotenv(os.path.join(BASE_DIR, '.env'))


# Quick-start development settings - unsuitable for production
# See https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/

# SECURITY WARNING: keep the secret key used in production secret!
_raw_secret_key = os.getenv('SECRET_KEY', '').strip()
DEBUG = os.getenv('DEBUG', 'True') == 'True'
TESTING = 'test' in sys.argv or ('pytest' in sys.argv[0] if sys.argv else False)

if not DEBUG and not TESTING:
    if not _raw_secret_key or len(_raw_secret_key) < 50 or _raw_secret_key.startswith('django-insecure-'):
        raise ImproperlyConfigured(
            "SECRET_KEY must be explicitly set to a strong secret (>= 50 chars, not django-insecure-*) when DEBUG=False."
        )
    SECRET_KEY = _raw_secret_key
else:
    SECRET_KEY = _raw_secret_key or 'django-insecure-m+l@_2&k^q3_e*@t!y*&q_w*&q_w*&q_w*&q_w*&q_w*&q'

_raw_allowed_hosts = [h.strip() for h in os.getenv('ALLOWED_HOSTS', '').split(',') if h.strip()]
if not DEBUG and not TESTING:
    if not _raw_allowed_hosts or '*' in _raw_allowed_hosts:
        raise ImproperlyConfigured(
            "ALLOWED_HOSTS must be explicitly configured without wildcard '*' when DEBUG=False."
        )
    ALLOWED_HOSTS = _raw_allowed_hosts
else:
    ALLOWED_HOSTS = _raw_allowed_hosts or ['*']


# Application definition

INSTALLED_APPS = [
    # Daphne must be listed before django.contrib.staticfiles for ASGI runserver
    'daphne',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    
    # Third party apps
    'corsheaders',
    'channels',
    
    # Local apps
    'accounts',
    'products',
    'crops',
    'chat',
    'orders',
    'analytics',
    'notifications',
    'posts',

    # Third party & utils
    'django_celery_beat',
    
    # REST Framework
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'drf_spectacular',
    'django_filters',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    *(
        ['whitenoise.middleware.WhiteNoiseMiddleware']
        if (not DEBUG or (BASE_DIR / 'staticfiles').exists())
        else []
    ),
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'farmket.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'farmket.wsgi.application'
ASGI_APPLICATION = 'farmket.asgi.application'


# Database
# https://docs.djangoproject.com/en/5.2/ref/settings/#databases

# ASGI-safe PostgreSQL connection management (P8-PERF-01):
# Keep CONN_MAX_AGE=0 under Channels/ASGI unless an operator explicitly configures pooling/WSGI.
_db_conn_max_age = 0 if TESTING else int(os.getenv('DB_CONN_MAX_AGE', '0'))
_db_options = {}
if not TESTING:
    _pg_stmt_timeout_ms = int(os.getenv('PG_STATEMENT_TIMEOUT_MS', '15000'))
    if _pg_stmt_timeout_ms > 0:
        _db_options['options'] = f'-c statement_timeout={_pg_stmt_timeout_ms}'

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('DB_NAME', 'farmket_db'),
        'USER': os.getenv('DB_USER', 'postgres'),
        'PASSWORD': os.getenv('DB_PASSWORD', ''),
        'HOST': os.getenv('DB_HOST', 'localhost'),
        'PORT': os.getenv('DB_PORT', '5432'),
        'CONN_MAX_AGE': _db_conn_max_age,
        'CONN_HEALTH_CHECKS': _db_conn_max_age > 0,
        **({'OPTIONS': _db_options} if _db_options else {}),
    }
}


# Password validation
# https://docs.djangoproject.com/en/5.2/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]


# Internationalization
# https://docs.djangoproject.com/en/5.2/topics/i18n/

LANGUAGE_CODE = 'en-us'

TIME_ZONE = 'UTC'

USE_I18N = True

USE_TZ = True


# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/5.2/howto/static-files/

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

# Media & Storage Configuration (Local disk by default; private S3 when USE_S3_STORAGE=True)
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'
DATA_UPLOAD_MAX_MEMORY_SIZE = int(os.getenv('DATA_UPLOAD_MAX_MEMORY_SIZE', 10 * 1024 * 1024))
FILE_UPLOAD_MAX_MEMORY_SIZE = int(os.getenv('FILE_UPLOAD_MAX_MEMORY_SIZE', 5 * 1024 * 1024))

USE_S3_STORAGE = os.getenv('USE_S3_STORAGE', 'False').lower() in ('true', '1', 't')
AWS_STORAGE_BUCKET_NAME = os.getenv('AWS_STORAGE_BUCKET_NAME', '').strip()
AWS_S3_REGION_NAME = os.getenv('AWS_S3_REGION_NAME', '').strip()
AWS_S3_ENDPOINT_URL = os.getenv('AWS_S3_ENDPOINT_URL', '').strip()
PRIVATE_MEDIA_URL_EXPIRE_SECONDS = int(os.getenv('PRIVATE_MEDIA_URL_EXPIRE_SECONDS', '300'))
PRIVATE_MEDIA_PRESIGNED_REDIRECT = os.getenv('PRIVATE_MEDIA_PRESIGNED_REDIRECT', 'False').lower() in ('true', '1', 't')

STORAGES = {
    'default': (
        {
            'BACKEND': 'storages.backends.s3boto3.S3Boto3Storage',
            'OPTIONS': get_private_media_s3_options(),
        }
        if USE_S3_STORAGE
        else {'BACKEND': 'django.core.files.storage.FileSystemStorage'}
    ),
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedStaticFilesStorage',
    },
}

# Chat Media Security & Limits (P4-CHAT-MEDIA)
CHAT_MEDIA_MAX_SIZES = {
    'image': int(os.getenv('CHAT_IMAGE_MAX_BYTES', 10 * 1024 * 1024)),
    'video': int(os.getenv('CHAT_VIDEO_MAX_BYTES', 25 * 1024 * 1024)),
    'audio': int(os.getenv('CHAT_AUDIO_MAX_BYTES', 15 * 1024 * 1024)),
    'document': int(os.getenv('CHAT_DOCUMENT_MAX_BYTES', 15 * 1024 * 1024)),
}
CHAT_MAX_IMAGE_PIXELS = int(os.getenv('CHAT_MAX_IMAGE_PIXELS', 25_000_000))
CHAT_ATTACHMENT_TOKEN_MAX_AGE = int(os.getenv('CHAT_ATTACHMENT_TOKEN_MAX_AGE', 900))

# Default primary key field type
# https://docs.djangoproject.com/en/5.2/ref/settings/#default-auto-field

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# Channels
# Use Redis for multi-instance sync if available, fallback to InMemoryChannelLayer for dev
REDIS_HOST = os.getenv('REDIS_HOST', '127.0.0.1')
REDIS_PORT = int(os.getenv('REDIS_PORT', 6379))
USE_REDIS_CHANNEL_LAYER = os.getenv('USE_REDIS_CHANNEL_LAYER', 'True').lower() in ('true', '1', 't')
USE_REDIS_CACHE = os.getenv('USE_REDIS_CACHE', 'True').lower() in ('true', '1', 't')
REDIS_CACHE_DB = os.getenv('REDIS_CACHE_DB', '1')
HEALTHCHECK_REQUIRE_REDIS = os.getenv(
    'HEALTHCHECK_REQUIRE_REDIS',
    'False' if (DEBUG or TESTING) else 'True',
).lower() in ('true', '1', 't')


def _is_redis_reachable() -> bool:
    try:
        import socket

        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(0.2)
        result = sock.connect_ex((REDIS_HOST, REDIS_PORT))
        sock.close()
        return result == 0
    except Exception:
        return False


def _init_channel_layer():
    if USE_REDIS_CHANNEL_LAYER and _is_redis_reachable():
        return {
            'default': {
                'BACKEND': 'channels_redis.core.RedisChannelLayer',
                'CONFIG': {
                    "hosts": [
                        {
                            "address": f"redis://{REDIS_HOST}:{REDIS_PORT}",
                            "socket_timeout": None,
                            "socket_connect_timeout": 5,
                            "health_check_interval": 30,
                        }
                    ],
                },
            },
        }
    return {
        'default': {
            'BACKEND': 'channels.layers.InMemoryChannelLayer'
        }
    }


def _init_caches():
    if not TESTING and USE_REDIS_CACHE and _is_redis_reachable():
        return {
            'default': {
                'BACKEND': 'django.core.cache.backends.redis.RedisCache',
                'LOCATION': os.getenv('REDIS_CACHE_URL', f'redis://{REDIS_HOST}:{REDIS_PORT}/{REDIS_CACHE_DB}'),
            }
        }
    return {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'farmket-local-cache',
        }
    }


CHANNEL_LAYERS = _init_channel_layer()
CACHES = _init_caches()

# Security Settings
SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'
CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_HTTPONLY = True
SESSION_COOKIE_HTTPONLY = True

TRUST_PROXY_HEADERS = os.getenv('TRUST_PROXY_HEADERS', 'False').lower() in ('true', '1', 't')
TRUST_X_FORWARDED_FOR = os.getenv('TRUST_X_FORWARDED_FOR', 'False').lower() in ('true', '1', 't')
USE_X_FORWARDED_HOST = TRUST_PROXY_HEADERS
if TRUST_PROXY_HEADERS:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

SECURE_SSL_REDIRECT = os.getenv(
    'SECURE_SSL_REDIRECT',
    'False' if (DEBUG or TESTING) else 'True',
).lower() in ('true', '1', 't')
SECURE_REDIRECT_EXEMPT = [r'^api/health/(live/|ready/)?$']
SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '0' if (DEBUG or TESTING) else '31536000'))
SECURE_HSTS_INCLUDE_SUBDOMAINS = os.getenv(
    'SECURE_HSTS_INCLUDE_SUBDOMAINS',
    'False' if (DEBUG or TESTING) else 'True',
).lower() in ('true', '1', 't')
SECURE_HSTS_PRELOAD = os.getenv('SECURE_HSTS_PRELOAD', 'False').lower() in ('true', '1', 't')
if not DEBUG and not TESTING:
    SECURE_REFERRER_POLICY = os.getenv('SECURE_REFERRER_POLICY', 'same-origin')
    SECURE_CROSS_ORIGIN_OPENER_POLICY = os.getenv('SECURE_CROSS_ORIGIN_OPENER_POLICY', 'same-origin')

# Base URLs
FRONTEND_BASE_URL = os.getenv('FRONTEND_BASE_URL', 'http://localhost:5173')
BACKEND_BASE_URL = os.getenv('BACKEND_BASE_URL', 'http://localhost:8000')
CSRF_TRUSTED_ORIGINS = [
    o.strip()
    for o in os.getenv('CSRF_TRUSTED_ORIGINS', f'{FRONTEND_BASE_URL},{BACKEND_BASE_URL}').split(',')
    if o.strip()
]

# CORS Settings
CORS_ALLOWED_ORIGINS = os.getenv('CORS_ALLOWED_ORIGINS', f"{FRONTEND_BASE_URL},http://127.0.0.1:5173,{BACKEND_BASE_URL},http://127.0.0.1:8000,http://localhost:8081,http://127.0.0.1:8081").split(',')
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    *default_headers,
    'x-client-platform',
]
if DEBUG:
    CORS_ALLOW_ALL_ORIGINS = True



# REST Framework configuration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'accounts.authentication.VersionedJWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 10,
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'DEFAULT_FILTER_BACKENDS': ['django_filters.rest_framework.DjangoFilterBackend'],
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '500/day',
        'user': '5000/day',
        'auth': '60/minute',
        'password_reset': '15/hour',
        'email_verification': '15/hour',
        'user_security': '30/minute',
        'payment_action': '30/minute',
        'webhook': '120/minute',
    },
}

# Spectacular configuration for Swagger/OpenAPI
SPECTACULAR_SETTINGS = {
    'TITLE': 'Farmket API',
    'DESCRIPTION': 'API for Farmket marketplace platform',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
    'COMPONENT_SPLIT_REQUEST': True,
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(days=1),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'TOKEN_OBTAIN_SERIALIZER': 'accounts.serializers.CustomTokenObtainPairSerializer',
}

# Email Configuration
EMAIL_BACKEND = os.getenv(
    'EMAIL_BACKEND',
    'django.core.mail.backends.console.EmailBackend' if DEBUG else 'django.core.mail.backends.smtp.EmailBackend'
)
EMAIL_HOST = os.getenv('EMAIL_HOST', 'localhost')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', 587))
EMAIL_USE_TLS = os.getenv('EMAIL_USE_TLS', 'True').lower() in ('true', '1', 't')
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', 'Farmket <no-reply@farmket.com>')


# Logging configuration
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'filters': {
        'redact_tokens': {
            '()': 'farmket.logging_filters.TokenRedactingFilter',
        },
    },
    'formatters': {
        'verbose': {
            'format': '{levelname} {asctime} {module} {process:d} {thread:d} {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'verbose',
            'filters': ['redact_tokens'],
        },
    },
    'root': {
        'handlers': ['console'],
        'level': 'INFO',
    },
}

# Celery Configuration
CELERY_BROKER_URL = os.getenv('CELERY_BROKER_URL', 'redis://127.0.0.1:6379/0')
CELERY_RESULT_BACKEND = os.getenv('CELERY_RESULT_BACKEND', 'redis://127.0.0.1:6379/0')
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = os.getenv('CELERY_TIMEZONE', 'Asia/Kolkata')
CELERY_ENABLE_UTC = True
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_TASK_ALWAYS_EAGER = TESTING or os.getenv('CELERY_TASK_ALWAYS_EAGER', 'False').lower() in ('true', '1')
CELERY_TASK_EAGER_PROPAGATES = True
CELERY_BEAT_SCHEDULE = {
    'check-upcoming-harvests-daily': {
        'task': 'crops.tasks.check_upcoming_harvests',
        'schedule': crontab(hour=8, minute=0),
    },
    'generate-daily-analytics-snapshot': {
        'task': 'analytics.tasks.generate_daily_snapshot',
        'schedule': crontab(hour=0, minute=5),
    },
    'recover-pending-push-deliveries': {
        'task': 'notifications.tasks.recover_pending_push_deliveries',
        'schedule': crontab(minute='*/2'),
    },
    'check-expo-push-receipts': {
        'task': 'notifications.tasks.check_expo_push_receipts',
        'schedule': crontab(minute='*/15'),
    },
    'send-abandoned-cart-reminders': {
        'task': 'notifications.tasks.send_abandoned_cart_reminders',
        'schedule': crontab(hour=18, minute=0),
    },
}

# Expo Push Notification Configuration (P4-PUSH-01)
EXPO_PUSH_API_URL = os.getenv('EXPO_PUSH_API_URL', 'https://exp.host/--/api/v2/push').rstrip('/')
EXPO_PUSH_ACCESS_TOKEN = os.getenv('EXPO_PUSH_ACCESS_TOKEN', '').strip()
EXPO_PUSH_ENABLED = os.getenv('EXPO_PUSH_ENABLED', 'True').lower() in ('true', '1', 't')

# OpenWeather Weather & Crop Advisory Configuration (P7-WTH-01)
OPENWEATHER_API_KEY = os.getenv('OPENWEATHER_API_KEY', '').strip()
OPENWEATHER_BASE_URL = os.getenv(
    'OPENWEATHER_BASE_URL',
    'https://api.openweathermap.org/data/2.5',
).strip().rstrip('/')
OPENWEATHER_ENABLED = os.getenv('OPENWEATHER_ENABLED', 'True').lower() in ('true', '1', 't')
OPENWEATHER_TIMEOUT_SECONDS = float(os.getenv('OPENWEATHER_TIMEOUT_SECONDS', '5.0'))
OPENWEATHER_MAX_RETRIES = int(os.getenv('OPENWEATHER_MAX_RETRIES', '2'))
WEATHER_CURRENT_CACHE_TTL = int(os.getenv('WEATHER_CURRENT_CACHE_TTL', str(30 * 60)))
WEATHER_FORECAST_CACHE_TTL = int(os.getenv('WEATHER_FORECAST_CACHE_TTL', str(3 * 60 * 60)))
WEATHER_STALE_CACHE_TTL = int(os.getenv('WEATHER_STALE_CACHE_TTL', str(24 * 60 * 60)))
WEATHER_COORDINATE_DECIMALS = int(os.getenv('WEATHER_COORDINATE_DECIMALS', '2'))

if TESTING:
    EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'

# Payment Gateway & Invoice Configuration (P3-PAY-01)
# Razorpay keys stay strictly server-side; Sandbox is strictly blocked when DEBUG=False and not TESTING.
PAYMENT_PROVIDER = os.getenv(
    'PAYMENT_PROVIDER',
    'sandbox' if (DEBUG or TESTING) else 'razorpay',
).strip().lower()
PAYMENT_CURRENCY = os.getenv('PAYMENT_CURRENCY', 'INR').strip().upper()
RAZORPAY_KEY_ID = os.getenv('RAZORPAY_KEY_ID', '')
RAZORPAY_KEY_SECRET = os.getenv('RAZORPAY_KEY_SECRET', '')
RAZORPAY_WEBHOOK_SECRET = os.getenv('RAZORPAY_WEBHOOK_SECRET', '')
SANDBOX_PAYMENT_SECRET = os.getenv(
    'SANDBOX_PAYMENT_SECRET',
    f'sandbox-dev-{SECRET_KEY}' if (DEBUG or TESTING) else '',
)

# Farmer Payout & Commission Configuration (P8-PAY-02 / FR-043)
# Default commission is strictly 0.00%; changes apply only to newly created ledger entries.
_raw_commission_rate = os.getenv('PLATFORM_COMMISSION_RATE', '0.00').strip() or '0.00'
try:
    PLATFORM_COMMISSION_RATE = Decimal(_raw_commission_rate).quantize(Decimal('0.01'))
except (InvalidOperation, ValueError) as exc:
    raise ImproperlyConfigured(
        f"Invalid PLATFORM_COMMISSION_RATE value: {_raw_commission_rate!r}. Must be a decimal between 0.00 and 100.00."
    ) from exc
if PLATFORM_COMMISSION_RATE < Decimal('0.00') or PLATFORM_COMMISSION_RATE > Decimal('100.00'):
    raise ImproperlyConfigured(
        f"PLATFORM_COMMISSION_RATE must be between 0.00 and 100.00 (got {PLATFORM_COMMISSION_RATE})."
    )

# Optional Sentry Error Tracking (active only when SENTRY_DSN env var is set)
init_sentry()



