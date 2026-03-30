"""Refresh token repository with SELECT FOR UPDATE race-condition fix [RT#5]."""
import time
from uuid import UUID, uuid4
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete
from app.models.refresh_token import RefreshToken


class RefreshTokenRepository:
    """Manages refresh token lifecycle — hashed storage, single-use rotation."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        user_id: UUID,
        workspace_id: UUID | None,
        token_hash: str,
        expires_at: int,
        since: int,
    ) -> RefreshToken:
        token = RefreshToken(
            id=uuid4(),
            user_id=user_id,
            workspace_id=workspace_id,
            token_hash=token_hash,
            expires_at=expires_at,
            revoked=False,
            since=since,
        )
        self.db.add(token)
        await self.db.flush()
        await self.db.refresh(token)
        return token

    async def get_by_hash_for_update(self, token_hash: str) -> RefreshToken | None:
        """SELECT FOR UPDATE prevents concurrent double-spend on the same token."""
        result = await self.db.execute(
            select(RefreshToken)
            .where(RefreshToken.token_hash == token_hash)
            .with_for_update()
        )
        return result.scalar_one_or_none()

    async def revoke(self, token_id: UUID) -> None:
        """Mark a single token as revoked."""
        await self.db.execute(
            update(RefreshToken)
            .where(RefreshToken.id == token_id)
            .values(revoked=True)
        )

    async def revoke_all_for_user_workspace(
        self,
        user_id: UUID,
        workspace_id: UUID | None,
    ) -> None:
        """Revoke all active tokens for a user+workspace (logout)."""
        await self.db.execute(
            update(RefreshToken)
            .where(
                RefreshToken.user_id == user_id,
                RefreshToken.workspace_id == workspace_id,
                RefreshToken.revoked == False,  # noqa: E712
            )
            .values(revoked=True)
        )
