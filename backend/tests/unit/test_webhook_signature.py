"""Unit tests for HMAC-SHA256 webhook signature utilities."""
import os
import time
import hmac

os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

from app.core.webhook_signature import (
    generate_secret,
    create_signature,
    verify_signature,
)


def _build_header(secret: str, body: bytes, timestamp: int | None = None) -> str:
    ts = timestamp if timestamp is not None else int(time.time())
    sig = create_signature(secret, ts, body)
    return f"t={ts},v1={sig}"


# ---------------------------------------------------------------------------
# generate_secret
# ---------------------------------------------------------------------------

def test_generate_secret_length():
    secret = generate_secret()
    # 48 bytes base64url → at least 64 chars
    assert len(secret) >= 60


def test_generate_secret_unique():
    s1 = generate_secret()
    s2 = generate_secret()
    assert s1 != s2


# ---------------------------------------------------------------------------
# create_signature
# ---------------------------------------------------------------------------

def test_create_signature_deterministic():
    secret = "my-signing-secret"
    body = b'{"event": "test"}'
    ts = 1700000000
    sig1 = create_signature(secret, ts, body)
    sig2 = create_signature(secret, ts, body)
    assert sig1 == sig2


def test_create_signature_changes_with_body():
    secret = "my-signing-secret"
    ts = 1700000000
    sig1 = create_signature(secret, ts, b"body-one")
    sig2 = create_signature(secret, ts, b"body-two")
    assert sig1 != sig2


# ---------------------------------------------------------------------------
# verify_signature
# ---------------------------------------------------------------------------

def test_valid_signature_passes():
    secret = generate_secret()
    body = b'{"type": "payment.succeeded"}'
    header = _build_header(secret, body)
    assert verify_signature(header, secret, body) is True


def test_tampered_body_fails():
    secret = generate_secret()
    body = b'{"type": "payment.succeeded"}'
    header = _build_header(secret, body)
    tampered_body = b'{"type": "payment.refunded"}'
    assert verify_signature(header, secret, tampered_body) is False


def test_wrong_secret_fails():
    secret = generate_secret()
    body = b'{"type": "test"}'
    header = _build_header(secret, body)
    wrong_secret = generate_secret()
    assert verify_signature(header, wrong_secret, body) is False


def test_expired_timestamp_fails():
    """Timestamp older than 300 seconds should be rejected."""
    secret = generate_secret()
    body = b'{"type": "test"}'
    old_ts = int(time.time()) - 400  # 400 seconds ago
    header = _build_header(secret, body, timestamp=old_ts)
    assert verify_signature(header, secret, body) is False


def test_future_timestamp_beyond_tolerance_fails():
    """Timestamp more than 300 seconds in the future is rejected."""
    secret = generate_secret()
    body = b'{"type": "test"}'
    future_ts = int(time.time()) + 400
    header = _build_header(secret, body, timestamp=future_ts)
    assert verify_signature(header, secret, body) is False


def test_missing_timestamp_header_fails():
    assert verify_signature("v1=somesig", "secret", b"body") is False


def test_missing_v1_header_fails():
    ts = int(time.time())
    assert verify_signature(f"t={ts}", "secret", b"body") is False


def test_malformed_header_fails():
    assert verify_signature("not-a-valid-header", "secret", b"body") is False


def test_empty_header_fails():
    assert verify_signature("", "secret", b"body") is False


def test_uses_compare_digest(monkeypatch):
    """Verify timing-safe comparison is used (hmac.compare_digest)."""
    calls = []
    original = hmac.compare_digest

    def spy(*args, **kwargs):
        calls.append(args)
        return original(*args, **kwargs)

    monkeypatch.setattr(hmac, "compare_digest", spy)

    secret = generate_secret()
    body = b'test body'
    header = _build_header(secret, body)
    verify_signature(header, secret, body)

    assert len(calls) == 1, "hmac.compare_digest was not called"
