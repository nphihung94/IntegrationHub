"""User repository — global table, no workspace_id scoping."""
import time
from uuid import UUID, uuid4
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.models.user import User
from app.core.constants import STATUS_ACTIVE


class UserRepository:
    """User is a global table — does NOT extend BaseRepository."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        email: str,
        password_hash: str,
        full_name: str,
        since: int,
    ) -> User:
        now = since
        user = User(
            id=uuid4(),
            email=email,
            password_hash=password_hash,
            full_name=full_name,
            is_verified=True,
            status=STATUS_ACTIVE,
            since=now,
            last_update=now,
        )
        self.db.add(user)
        await self.db.flush()
        await self.db.refresh(user)
        return user

    async def get_by_email(self, email: str) -> User | None:
        result = await self.db.execute(
            select(User).where(User.email == email)
        )
        return result.scalar_one_or_none()

    async def get_by_id(self, user_id: UUID) -> User | None:
        result = await self.db.execute(
            select(User).where(User.id == user_id)
        )
        return result.scalar_one_or_none()

    async def update_status(self, user_id: UUID, status: int) -> None:
        await self.db.execute(
            update(User)
            .where(User.id == user_id)
            .values(status=status, last_update=int(time.time()))
        )

    async def update_verification(self, user_id: UUID, since_update: int) -> None:
        """Set is_verified=True and status=STATUS_ACTIVE."""
        await self.db.execute(
            update(User)
            .where(User.id == user_id)
            .values(
                is_verified=True,
                status=STATUS_ACTIVE,
                last_update=since_update,
            )
        )
