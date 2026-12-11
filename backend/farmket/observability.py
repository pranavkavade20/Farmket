import os
from farmket.logging_filters import redact_sensitive_tokens

SENSITIVE_KEYS = (
    'password',
    'token',
    'secret',
    'signature',
    'authorization',
    'cookie',
    'refresh',
    'access',
)

SENSITIVE_HEADER_KEYS = {'authorization', 'cookie', 'set-cookie', 'x-forwarded-for', 'x-real-ip'}


def _scrub_mapping(mapping: dict) -> dict:
    cleaned = {}
    for key, val in mapping.items():
        key_str = str(key)
        lowered = key_str.lower()
        if lowered in SENSITIVE_HEADER_KEYS or any(tok in lowered for tok in SENSITIVE_KEYS):
            cleaned[key_str] = '[REDACTED]'
        elif isinstance(val, dict):
            cleaned[key_str] = _scrub_mapping(val)
        elif isinstance(val, str):
            cleaned[key_str] = redact_sensitive_tokens(val)
        else:
            cleaned[key_str] = val
    return cleaned


def scrub_sentry_event(event: dict, hint: dict | None = None) -> dict:
    """Strip headers, query tokens, and credentials from outgoing Sentry error payloads."""
    if not isinstance(event, dict):
        return event

    req = event.get('request')
    if isinstance(req, dict):
        if isinstance(req.get('url'), str):
            req['url'] = redact_sensitive_tokens(req['url'])
        if isinstance(req.get('query_string'), str):
            req['query_string'] = redact_sensitive_tokens(req['query_string'])
        if isinstance(req.get('headers'), dict):
            req['headers'] = _scrub_mapping(req['headers'])
        if isinstance(req.get('data'), dict):
            req['data'] = _scrub_mapping(req['data'])
        if isinstance(req.get('cookies'), dict):
            req['cookies'] = {'[REDACTED]': '[REDACTED]'}

    if isinstance(event.get('user'), dict):
        user_info = event['user']
        for pii_key in ('email', 'ip_address', 'username'):
            if pii_key in user_info:
                user_info[pii_key] = '[REDACTED]'

    if isinstance(event.get('extra'), dict):
        event['extra'] = _scrub_mapping(event['extra'])

    return event


def init_sentry() -> bool:
    """
    Initialize optional Sentry SDK error tracking strictly from SENTRY_DSN env var.
    Returns True when initialized, False when unconfigured.
    """
    dsn = os.getenv('SENTRY_DSN', '').strip()
    if not dsn:
        return False

    import sentry_sdk

    traces_rate = float(os.getenv('SENTRY_TRACES_SAMPLE_RATE', '0.0'))
    environment = os.getenv('SENTRY_ENVIRONMENT', 'production').strip() or 'production'
    release = os.getenv('SENTRY_RELEASE', '').strip() or None

    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        release=release,
        traces_sample_rate=traces_rate,
        send_default_pii=False,
        before_send=scrub_sentry_event,
    )
    return True
