import ipaddress
from django.conf import settings
from accounts.models import AdminAuditLog

SENSITIVE_KEY_TOKENS = (
    'password',
    'token',
    'secret',
    'signature',
    'refresh',
    'access',
    'authorization',
    'cookie',
)


def resolve_audit_ip(request) -> str | None:
    """
    Resolve client IP address conservatively.
    Uses REMOTE_ADDR by default and only parses X-Forwarded-For when
    settings.TRUST_X_FORWARDED_FOR is explicitly enabled behind a trusted proxy.
    """
    if request is None:
        return None

    candidate = None
    if getattr(settings, 'TRUST_X_FORWARDED_FOR', False):
        xff = request.META.get('HTTP_X_FORWARDED_FOR', '')
        if xff:
            candidate = xff.split(',')[0].strip()

    if not candidate:
        candidate = (request.META.get('REMOTE_ADDR') or '').strip()

    if not candidate:
        return None

    try:
        return str(ipaddress.ip_address(candidate))
    except ValueError:
        return None


def _sanitize_value(value):
    if isinstance(value, dict):
        return _sanitize_metadata(value)
    if isinstance(value, list):
        return [_sanitize_value(item) for item in value]
    return value


def _sanitize_metadata(metadata: dict | None) -> dict:
    if not metadata or not isinstance(metadata, dict):
        return {}
    cleaned = {}
    for key, val in metadata.items():
        key_str = str(key)
        lowered = key_str.lower()
        if any(tok in lowered for tok in SENSITIVE_KEY_TOKENS):
            continue
        cleaned[key_str] = _sanitize_value(val)
    return cleaned


class AdminAuditService:
    """
    Centralized service for creating append-only AdminAuditLog records.
    Must be called inside the same transaction.atomic() block as the
    underlying governance mutation so audit failure rolls back the action.
    """

    @staticmethod
    def record(
        *,
        actor,
        action: str,
        target_type: str,
        target_id: int,
        target_label: str = '',
        reason: str = '',
        metadata: dict | None = None,
        request=None,
    ) -> AdminAuditLog:
        return AdminAuditLog.objects.create(
            actor=actor if (actor and getattr(actor, 'pk', None)) else None,
            actor_email=(getattr(actor, 'email', '') or '')[:254],
            actor_username=(getattr(actor, 'username', '') or '')[:150],
            action=action[:64],
            target_type=target_type[:64],
            target_id=int(target_id),
            target_label=(target_label or '')[:255],
            reason=(reason or '').strip(),
            metadata=_sanitize_metadata(metadata),
            ip_address=resolve_audit_ip(request),
        )
