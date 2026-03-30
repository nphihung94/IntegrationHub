"""Workspace service — CRUD, member invite/remove/role-change."""
import time
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import STATUS_ACTIVE, STATUS_FAILED, ROLE_OWNER
from app.core.security import ActorContext
from app.repositories.workspace_repository import WorkspaceRepository
from app.repositories.workspace_member_repository import WorkspaceMemberRepository
from app.repositories.user_repository import UserRepository
from sqlalchemy import select
from app.models.workspace import Workspace
from app.models.workspace_member import WorkspaceMember
from app.schemas.workspace_schemas import WorkspaceResponse, MemberResponse


class WorkspaceService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.workspaces = WorkspaceRepository(db)
        self.members = WorkspaceMemberRepository(db)
        self.users = UserRepository(db)

    async def create(self, owner_id: UUID, name: str, slug: str) -> WorkspaceResponse:
        existing = await self.workspaces.get_by_slug(slug)
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug already taken")

        now = int(time.time())
        workspace = Workspace(
            id=uuid4(),
            name=name,
            slug=slug,
            owner_id=owner_id,
            plan="free",
            status=STATUS_ACTIVE,
            settings={},
            since=now,
            last_update=now,
        )
        await self.workspaces.create_workspace(workspace)

        owner = await self.users.get_by_id(owner_id)
        user_export = {
            "email": owner.email if owner else "",
            "full_name": owner.full_name if owner else "",
        }
        member = WorkspaceMember(
            id=uuid4(),
            workspace_id=workspace.id,
            user_id=owner_id,
            user_export=user_export,
            role=ROLE_OWNER,
            since=now,
        )
        await self.members.create_member(member)
        await self.db.commit()
        return WorkspaceResponse.model_validate(workspace)

    async def get(self, workspace_id: UUID) -> WorkspaceResponse:
        workspace = await self.workspaces.get_by_id(workspace_id, workspace_id)
        if not workspace:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace not found")
        return WorkspaceResponse.model_validate(workspace)

    async def update(self, workspace_id: UUID, name: str | None, settings: dict | None) -> WorkspaceResponse:
        fields: dict = {"last_update": int(time.time())}
        if name is not None:
            fields["name"] = name
        if settings is not None:
            fields["settings"] = settings
        await self.workspaces.update_fields(workspace_id, workspace_id, **fields)
        await self.db.commit()
        return await self.get(workspace_id)

    async def delete(self, workspace_id: UUID) -> None:
        """Soft delete — set status to STATUS_FAILED (-10)."""
        await self.workspaces.update_fields(
            workspace_id,
            workspace_id,
            status=STATUS_FAILED,
            last_update=int(time.time()),
        )
        await self.db.commit()

    async def invite_member(
        self,
        workspace_id: UUID,
        email: str,
        role: int,
        actor: ActorContext,
    ) -> MemberResponse:
        user = await self.users.get_by_email(email)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        existing = await self.members.get_by_user(workspace_id, user.id)
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User is already a member")

        now = int(time.time())
        user_export = {"email": user.email, "full_name": user.full_name}
        member = WorkspaceMember(
            id=uuid4(),
            workspace_id=workspace_id,
            user_id=user.id,
            user_export=user_export,
            role=role,
            since=now,
        )
        await self.members.create_member(member)
        await self.db.commit()
        return MemberResponse.model_validate(member)

    async def list_members(self, workspace_id: UUID) -> list[MemberResponse]:
        rows = await self.members.list_all(workspace_id)
        return [MemberResponse.model_validate(r) for r in rows]

    async def change_role(
        self,
        workspace_id: UUID,
        user_id: UUID,
        new_role: int,
        actor: ActorContext,
    ) -> None:
        member = await self.members.get_by_user(workspace_id, user_id)
        if not member:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
        if member.role == ROLE_OWNER:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot change owner role")
        await self.members.update_role(workspace_id, user_id, new_role)
        await self.db.commit()

    async def remove_member(
        self,
        workspace_id: UUID,
        user_id: UUID,
        actor: ActorContext,
    ) -> None:
        member = await self.members.get_by_user(workspace_id, user_id)
        if not member:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
        if member.role == ROLE_OWNER:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot remove workspace owner")
        await self.members.remove_member(workspace_id, user_id)
        await self.db.commit()

    async def list_for_user(self, user_id: UUID) -> list[WorkspaceResponse]:
        """Return all workspaces where user is a member (used by login flow to auto-select workspace)."""
        result = await self.db.execute(
            select(Workspace)
            .join(WorkspaceMember, WorkspaceMember.workspace_id == Workspace.id)
            .where(WorkspaceMember.user_id == user_id)
            .order_by(Workspace.since.asc())
        )
        return [WorkspaceResponse.model_validate(w) for w in result.scalars().all()]
