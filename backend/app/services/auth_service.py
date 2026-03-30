"""Auth service — register, login, refresh, logout, verify email, get_me.

Refresh token storage strategy:
  - token_plain: 48-byte cryptographically random URL-safe string (sent to client via HttpOnly cookie)
  - token_hash:  SHA-256(token_plain) stored in DB — deterministic, fast lookup, SELECT FOR UPDATE safe
  - SHA-256 of a 48-byte random token is computationally safe without bcrypt (entropy >> bcrypt benefit)
"""
import hashlib
import time
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import STATUS_ACTIVE
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
)
from app.core.config import settings
from app.repositories.user_repository import UserRepository
from app.repositories.refresh_token_repository import RefreshTokenRepository
from app.repositories.workspace_member_repository import WorkspaceMemberRepository
from app.schemas.auth_schemas import TokenResponse, UserResponse

# Sentinel workspace UUID when no workspace context is provided at login
_NO_WORKSPACE = UUID("00000000-0000-0000-0000-000000000000")


def _sha256(token_plain: str) -> str:
    """Deterministic hash for DB lookup. Safe for high-entropy random tokens."""
    return hashlib.sha256(token_plain.encode()).hexdigest()


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.users = UserRepository(db)
        self.tokens = RefreshTokenRepository(db)
        self.members = WorkspaceMemberRepository(db)

    async def register(self, email: str, password: str, full_name: str) -> UserResponse:
        existing = await self.users.get_by_email(email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email already registered",
            )
        pw_hash = hash_password(password)
        now = int(time.time())
        user = await self.users.create(
            email=email,
            password_hash=pw_hash,
            full_name=full_name,
            since=now,
        )
        await self.db.commit()
        return UserResponse.model_validate(user)

    async def verify_email(self, user_id: UUID) -> None:
        """Stub: auto-set verified + active (no real email token check for MVP)."""
        now = int(time.time())
        await self.users.update_verification(user_id, since_update=now)
        await self.db.commit()

    async def login(
        self,
        email: str,
        password: str,
        workspace_id: UUID | None,
    ) -> tuple[TokenResponse, str]:
        user = await self.users.get_by_email(email)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        if not verify_password(password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect password")
        if user.status != STATUS_ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account not active — verify your email first",
            )

        role = 0
        effective_workspace_id = workspace_id or _NO_WORKSPACE
        if workspace_id:
            member = await self.members.get_by_user(workspace_id, user.id)
            role = member.role if member else 0

        access_token = create_access_token(user.id, effective_workspace_id, role)
        refresh_plain, _ = create_refresh_token()  # _ = bcrypt hash (unused; we store SHA-256)
        token_hash = _sha256(refresh_plain)

        now = int(time.time())
        expires_at = now + settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600
        await self.tokens.create(
            user_id=user.id,
            workspace_id=workspace_id,
            token_hash=token_hash,
            expires_at=expires_at,
            since=now,
        )
        await self.db.commit()

        return (
            TokenResponse(
                access_token=access_token,
                expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            ),
            refresh_plain,
        )

    async def refresh(self, token_plain: str) -> tuple[TokenResponse, str]:
        """Rotate refresh token. Uses SELECT FOR UPDATE to prevent race conditions [RT#5]."""
        lookup_hash = _sha256(token_plain)
        stored = await self.tokens.get_by_hash_for_update(lookup_hash)

        if not stored:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

        now = int(time.time())
        if stored.revoked or stored.expires_at < now:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token expired or revoked",
            )

        role = 0
        if stored.workspace_id:
            member = await self.members.get_by_user(stored.workspace_id, stored.user_id)
            role = member.role if member else 0

        effective_workspace_id = stored.workspace_id or _NO_WORKSPACE

        # Revoke old token before issuing new pair
        await self.tokens.revoke(stored.id)

        new_access = create_access_token(stored.user_id, effective_workspace_id, role)
        new_plain, _ = create_refresh_token()
        new_hash = _sha256(new_plain)

        expires_at = now + settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600
        await self.tokens.create(
            user_id=stored.user_id,
            workspace_id=stored.workspace_id,
            token_hash=new_hash,
            expires_at=expires_at,
            since=now,
        )
        await self.db.commit()

        return (
            TokenResponse(
                access_token=new_access,
                expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            ),
            new_plain,
        )

    async def logout(self, user_id: UUID, workspace_id: UUID | None) -> None:
        await self.tokens.revoke_all_for_user_workspace(user_id, workspace_id)
        await self.db.commit()

    async def get_me(self, user_id: UUID) -> UserResponse:
        user = await self.users.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        return UserResponse.model_validate(user)
