"""Unit tests for JWT and password hashing utilities."""
import os
import time
import uuid
import pytest

os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-testing-only")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

import jwt as pyjwt
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_access_token,
    ActorContext,
)


# ---------------------------------------------------------------------------
# Password hashing
# ---------------------------------------------------------------------------

def test_hash_password_produces_hash():
    hashed = hash_password("MyPassword123")
    assert hashed != "MyPassword123"
    assert hashed.startswith("$2b$")


def test_verify_password_correct():
    plain = "Secure#Pass99"
    hashed = hash_password(plain)
    assert verify_password(plain, hashed) is True


def test_verify_password_wrong():
    hashed = hash_password("CorrectPassword")
    assert verify_password("WrongPassword", hashed) is False


def test_hash_password_unique_salts():
    """Two hashes of same password differ (bcrypt random salt)."""
    plain = "SamePassword"
    h1 = hash_password(plain)
    h2 = hash_password(plain)
    assert h1 != h2


# ---------------------------------------------------------------------------
# JWT access token
# ---------------------------------------------------------------------------

def test_create_access_token_returns_string():
    user_id = uuid.uuid4()
    ws_id = uuid.uuid4()
    token = create_access_token(user_id, ws_id, role=1)
    assert isinstance(token, str)
    assert len(token) > 0


def test_decode_access_token_fields():
    user_id = uuid.uuid4()
    ws_id = uuid.uuid4()
    role = 5
    token = create_access_token(user_id, ws_id, role)
    payload = decode_access_token(token)

    assert payload["sub"] == str(user_id)
    assert payload["workspace_id"] == str(ws_id)
    assert payload["role"] == role
    assert "iat" in payload
    assert "exp" in payload


def test_decode_expired_token_raises():
    """Manually craft an expired token and confirm decode raises."""
    from app.core.config import settings
    now = int(time.time())
    payload = {
        "sub": str(uuid.uuid4()),
        "workspace_id": str(uuid.uuid4()),
        "role": 0,
        "iat": now - 3600,
        "exp": now - 1800,  # expired 30 min ago
    }
    expired_token = pyjwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    with pytest.raises(pyjwt.InvalidTokenError):
        decode_access_token(expired_token)


def test_decode_token_wrong_secret_raises():
    user_id = uuid.uuid4()
    ws_id = uuid.uuid4()
    token = create_access_token(user_id, ws_id, role=0)
    # Tamper: re-sign with a different secret
    payload = decode_access_token(token)
    tampered = pyjwt.encode(payload, "wrong-secret", algorithm="HS256")
    with pytest.raises(pyjwt.InvalidTokenError):
        decode_access_token(tampered)


# ---------------------------------------------------------------------------
# Refresh token
# ---------------------------------------------------------------------------

def test_create_refresh_token_returns_tuple():
    plain, hashed = create_refresh_token()
    assert isinstance(plain, str)
    assert isinstance(hashed, str)
    assert len(plain) >= 48


def test_create_refresh_token_unique():
    plain1, _ = create_refresh_token()
    plain2, _ = create_refresh_token()
    assert plain1 != plain2


# ---------------------------------------------------------------------------
# ActorContext
# ---------------------------------------------------------------------------

def test_actor_context_fields():
    uid = uuid.uuid4()
    actor = ActorContext(id=uid, type="user")
    assert actor.id == uid
    assert actor.type == "user"


def test_actor_context_system_type():
    actor = ActorContext(id=None, type="system")
    assert actor.id is None
    assert actor.type == "system"


def test_actor_context_webhook_type():
    actor = ActorContext(id=uuid.uuid4(), type="webhook")
    assert actor.type == "webhook"
