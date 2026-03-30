"""Unit tests for secret masking utility."""
import os
import pytest

os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

from app.core.masking import mask_headers, mask_body, truncate_body


# ---------------------------------------------------------------------------
# mask_headers
# ---------------------------------------------------------------------------

def test_mask_authorization_header():
    headers = {"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig"}
    result = mask_headers(headers)
    assert result["Authorization"] == "[REDACTED]"


def test_mask_api_key_header():
    headers = {"X-Api-Key": "sk-abc123", "Content-Type": "application/json"}
    result = mask_headers(headers)
    assert result["X-Api-Key"] == "[REDACTED]"
    assert result["Content-Type"] == "application/json"


def test_mask_cookie_header():
    headers = {"Cookie": "session=abc; refresh=xyz"}
    result = mask_headers(headers)
    assert result["Cookie"] == "[REDACTED]"


def test_safe_headers_unchanged():
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Request-Id": "req-123",
    }
    result = mask_headers(headers)
    assert result == headers


def test_mask_headers_case_insensitive():
    """Header key matching is case-insensitive."""
    headers = {"AUTHORIZATION": "Bearer token123"}
    result = mask_headers(headers)
    assert result["AUTHORIZATION"] == "[REDACTED]"


def test_mask_headers_empty():
    assert mask_headers({}) == {}
    assert mask_headers(None) == {}


# ---------------------------------------------------------------------------
# mask_body
# ---------------------------------------------------------------------------

def test_mask_password_key_in_body():
    body = {"username": "alice", "password": "supersecret"}
    result = mask_body(body)
    assert result["password"] == "[REDACTED]"
    assert result["username"] == "alice"


def test_mask_nested_json_keys():
    body = {
        "user": {
            "email": "alice@example.com",
            "secret": "top-secret",
            "api_key": "sk-123",
        }
    }
    result = mask_body(body)
    assert result["user"]["secret"] == "[REDACTED]"
    assert result["user"]["api_key"] == "[REDACTED]"
    assert result["user"]["email"] == "alice@example.com"


def test_mask_bearer_token_in_string():
    """Bearer pattern in string values is redacted."""
    body = {"message": "Use token Bearer eyJhbGci.payload.sig for auth"}
    result = mask_body(body)
    assert "[REDACTED]" in result["message"]
    assert "eyJhbGci" not in result["message"]


def test_mask_jwt_pattern_in_string():
    """JWT pattern (eyJ...) in string value is redacted."""
    body = {"debug": "token=eyJhbGciOiJIUzI1NiJ9.dGVzdA.abc123"}
    result = mask_body(body)
    assert "eyJhbGciOiJIUzI1NiJ9" not in result["debug"]


def test_mask_body_list():
    """Lists are recursively processed."""
    body = [{"password": "secret"}, {"username": "alice"}]
    result = mask_body(body)
    assert result[0]["password"] == "[REDACTED]"
    assert result[1]["username"] == "alice"


def test_mask_body_non_sensitive_values_unchanged():
    body = {"status": "ok", "count": 42, "enabled": True}
    result = mask_body(body)
    assert result == body


# ---------------------------------------------------------------------------
# truncate_body
# ---------------------------------------------------------------------------

def test_truncate_large_body():
    large_body = "x" * (10 * 1024 + 1)  # 10KB + 1 byte
    result = truncate_body(large_body)
    assert result is not None
    assert "[TRUNCATED]" in result
    assert len(result.encode("utf-8")) <= 10 * 1024 + len("\n[TRUNCATED]".encode())


def test_truncate_body_under_limit():
    small_body = "hello world"
    assert truncate_body(small_body) == small_body


def test_truncate_body_none():
    assert truncate_body(None) is None


def test_truncate_body_empty_string():
    assert truncate_body("") == ""


def test_truncate_body_exactly_at_limit():
    body = "a" * (10 * 1024)
    result = truncate_body(body)
    assert "[TRUNCATED]" not in result
