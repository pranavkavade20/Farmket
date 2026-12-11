from django.conf import settings
from django.db import connections
from django.http import JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def liveness_view(request):
    """Fast process liveness probe (no external dependency checks)."""
    return JsonResponse({'status': 'ok'}, status=200)


@require_GET
def readiness_view(request):
    """
    Readiness probe verifying PostgreSQL and Redis reachability without
    exposing connection strings, hosts, credentials, or exception details.
    """
    checks = {
        'database': 'unavailable',
        'redis': 'unavailable',
    }

    db_ok = False
    try:
        with connections['default'].cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
        checks['database'] = 'ok'
        db_ok = True
    except Exception:
        checks['database'] = 'unavailable'

    require_redis = getattr(
        settings,
        'HEALTHCHECK_REQUIRE_REDIS',
        not (getattr(settings, 'DEBUG', False) or getattr(settings, 'TESTING', False)),
    )
    redis_ok = False
    try:
        import redis

        client = redis.Redis(
            host=getattr(settings, 'REDIS_HOST', '127.0.0.1'),
            port=int(getattr(settings, 'REDIS_PORT', 6379)),
            socket_connect_timeout=1.0,
            socket_timeout=1.0,
        )
        redis_ok = bool(client.ping())
        checks['redis'] = 'ok' if redis_ok else 'unavailable'
    except Exception:
        checks['redis'] = 'unavailable'

    overall_ok = db_ok and (redis_ok or not require_redis)
    payload = {
        'status': 'ok' if overall_ok else 'degraded',
        'checks': checks,
    }
    return JsonResponse(payload, status=200 if overall_ok else 503)
