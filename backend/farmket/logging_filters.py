import logging
import re

_QUERY_TOKEN_RE = re.compile(r'((?:^|[?&])(?:token|appid|api_key)=)[^&\s"\']+', re.IGNORECASE)
_BEARER_TOKEN_RE = re.compile(r'(Bearer\s+)[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.?[A-Za-z0-9\-_=]*', re.IGNORECASE)


def redact_sensitive_tokens(text: str) -> str:
    """Scrub signed download/WebSocket ?token=, provider ?appid= parameters, and JWT Bearer headers."""
    if not text:
        return text
    cleaned = _QUERY_TOKEN_RE.sub(r'\1[REDACTED]', text)
    cleaned = _BEARER_TOKEN_RE.sub(r'\1[REDACTED]', cleaned)
    return cleaned


class TokenRedactingFilter(logging.Filter):
    """Logging filter preventing JWTs and signed URL tokens from leaking into logs."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            rendered = record.getMessage()
            scrubbed = redact_sensitive_tokens(rendered)
            if scrubbed != rendered:
                record.msg = scrubbed
                record.args = ()
        except Exception:
            pass
        return True
