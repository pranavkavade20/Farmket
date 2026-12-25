import logging
from django.core.cache import cache

logger = logging.getLogger(__name__)


def safe_cache_get(key: str, default=None):
    """Read from cache and fall back safely if Redis is temporarily unavailable."""
    try:
        return cache.get(key, default)
    except Exception as exc:
        logger.warning('Cache GET failed for key=%s (%s); falling back to DB.', key, exc.__class__.__name__)
        return default


def safe_cache_set(key: str, value, timeout: int = 300) -> bool:
    """Write to cache without failing the request if Redis is unavailable."""
    try:
        cache.set(key, value, timeout=timeout)
        return True
    except Exception as exc:
        logger.warning('Cache SET failed for key=%s (%s); continuing uncached.', key, exc.__class__.__name__)
        return False


def safe_cache_delete(key: str) -> bool:
    """Invalidate a cache key gracefully; short TTL bounds staleness if Redis errors."""
    try:
        cache.delete(key)
        return True
    except Exception as exc:
        logger.warning('Cache DELETE failed for key=%s (%s); entry will expire via TTL.', key, exc.__class__.__name__)
        return False
