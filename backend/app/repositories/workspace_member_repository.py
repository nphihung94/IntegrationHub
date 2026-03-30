"""Workspace member repository — extends BaseRepository with user-scoped lookups."""
from uuid import UUID
from sqlalchemy import select, update, delete
from app.core.base_repository import BaseRepository
from app.models.workspace_member import WorkspaceMember


class WorkspaceMemberRepository(BaseRepository[WorkspaceMember]):
    """Member queries — always scoped by workspace_id first."""

    def __init__(self, db):
        super().__init__(WorkspaceMember, db)

    async def get_by_user(self, workspace_id: UUID, user_id: UUID) -> WorkspaceMember | None:
        result = await self.db.execute(
            select(WorkspaceMember).where(
                WorkspaceMember.workspace_id == workspace_id,
                WorkspaceMember.user_id == user_id,
            )
        )
        return result.scalar_one_or_none()

    async def create_member(self, member: WorkspaceMember) -> WorkspaceMember:
        return await self.create(member)

    async def update_role(self, workspace_id: UUID, user_id: UUID, new_role: int) -> None:
        await self.db.execute(
            update(WorkspaceMember)
            .where(
                WorkspaceMember.workspace_id == workspace_id,
                WorkspaceMember.user_id == user_id,
            )
            .values(role=new_role)
        )

    async def remove_member(self, workspace_id: UUID, user_id: UUID) -> None:
        await self.db.execute(
            delete(WorkspaceMember).where(
                WorkspaceMember.workspace_id == workspace_id,
                WorkspaceMember.user_id == user_id,
            )
        )
