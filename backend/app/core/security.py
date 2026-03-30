"""JWT encode/decode and password hashing utilities."""
import secrets
import time
from uuid import UUID
from dataclasses import dataclass
from typing import Literal

import bcrypt
import jwt

from app.core.config import settings


@dataclass
class ActorContext:
    """Injected from JWT middleware. Never accept actor_id from caller."""
    id: UUID | None
    type: Literal["user", "system", "webhook", "external"]


def hash_password(plain: str) -> str:
    """Bcrypt hash with cost 12."""
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt(rounds=12)).decode()


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def create_access_token(user_id: UUID, workspace_id: UUID, role: int) -> str:
    """Create 15-min stateless JWT. Payload: sub, workspace_id, role, iat, exp."""
    now = int(time.time())
    payload = {
        "sub": str(user_id),
        "workspace_id": str(workspace_id),
        "role": role,
        "iat": now,
        "exp": now + settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token() -> tuple[str, str]:
    """Returns (plaintext_token, bcrypt_hash). Store hash only."""
    token = secrets.token_urlsafe(48)
    token_hash = bcrypt.hashpw(token.encode(), bcrypt.gensalt(rounds=12)).decode()
    return token, token_hash


def decode_access_token(token: str) -> dict:
    """Decode and verify JWT. Raises jwt.InvalidTokenError on failure."""
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
