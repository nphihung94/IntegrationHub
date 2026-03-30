"""Workspace repository — extends BaseRepository with slug lookup."""
from uuid import UUID
from sqlalchemy import select
from app.core.base_repository import BaseRepository
from app.models.workspace import Workspace


class WorkspaceRepository(BaseRepository[Workspace]):
    """Workspace queries — all scoped by workspace_id except slug lookup (global unique)."""

    def __init__(self, db):
        super().__init__(Workspace, db)

    async def get_by_slug(self, slug: str) -> Workspace | None:
        """Slug is globally unique — no workspace_id filter needed."""
        result = await self.db.execute(
            select(Workspace).where(Workspace.slug == slug)
        )
        return result.scalar_one_or_none()

    async def create_workspace(self, workspace: Workspace) -> Workspace:
        """Insert a new workspace record."""
        return await self.create(workspace)
