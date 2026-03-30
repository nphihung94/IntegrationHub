"""Secret masking utility for log storage. Applied BEFORE DB write."""
import re
import json
from typing import Any

SENSITIVE_HEADERS = {
    "authorization", "x-api-key", "x-hub-signature",
    "x-hub-signature-256", "cookie", "x-auth-token",
}

SENSITIVE_JSON_KEYS = {
    "token", "api_key", "password", "secret", "access_token",
    "refresh_token", "credentials", "api_secret", "private_key",
}

# Regex patterns to catch secrets in string values
_SECRET_PATTERNS = [
    re.compile(r"Bearer\s+[A-Za-z0-9\-_\.]+"),
    re.compile(r"eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+"),  # JWT
    re.compile(r"AKIA[0-9A-Z]{16}"),  # AWS access key
]

MAX_BODY_BYTES = 10 * 1024  # 10KB


def mask_headers(headers: dict) -> dict:
    """Replace sensitive header values with [REDACTED]."""
    return {
        k: "[REDACTED]" if k.lower() in SENSITIVE_HEADERS else v
        for k, v in (headers or {}).items()
    }


def mask_body(body: Any) -> Any:
    """Deep-scan dict/list, redact sensitive keys and regex-matched values."""
    if isinstance(body, dict):
        return {
            k: "[REDACTED]" if k.lower() in SENSITIVE_JSON_KEYS else mask_body(v)
            for k, v in body.items()
        }
    if isinstance(body, list):
        return [mask_body(item) for item in body]
    if isinstance(body, str):
        return _mask_string(body)
    return body


def _mask_string(text: str) -> str:
    for pattern in _SECRET_PATTERNS:
        text = pattern.sub("[REDACTED]", text)
    return text


def truncate_body(body: str | None, max_bytes: int = MAX_BODY_BYTES) -> str | None:
    """Truncate body string at max_bytes, append note if truncated."""
    if not body:
        return body
    encoded = body.encode("utf-8", errors="replace")
    if len(encoded) <= max_bytes:
        return body
    return encoded[:max_bytes].decode("utf-8", errors="replace") + "\n[TRUNCATED]"


def safe_parse_json(text: str | bytes | None) -> Any:
    """Try to parse JSON body, return raw string if not valid JSON."""
    if not text:
        return None
    try:
        raw = text.decode() if isinstance(text, bytes) else text
        return json.loads(raw)
    except Exception:
        return text if isinstance(text, str) else text.decode("utf-8", errors="replace")
