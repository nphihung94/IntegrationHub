"""Workspace router — CRUD and member management endpoints."""
from uuid import UUID
from fastapi import APIRouter, status

from app.core.deps import DbSession, CurrentActor, WorkspaceId
from app.schemas.workspace_schemas import (
    CreateWorkspaceRequest,
    UpdateWorkspaceRequest,
    WorkspaceResponse,
    InviteMemberRequest,
    MemberResponse,
    ChangeRoleRequest,
)
from app.services.workspace_service import WorkspaceService

router = APIRouter(prefix="/workspaces", tags=["workspaces"])


@router.get("", response_model=list[WorkspaceResponse])
async def list_my_workspaces(db: DbSession, actor: CurrentActor) -> list[WorkspaceResponse]:
    """List all workspaces the authenticated user is a member of."""
    svc = WorkspaceService(db)
    return await svc.list_for_user(actor.id)


@router.post("", response_model=WorkspaceResponse, status_code=status.HTTP_201_CREATED)
async def create_workspace(
    body: CreateWorkspaceRequest,
    db: DbSession,
    actor: CurrentActor,
) -> WorkspaceResponse:
    svc = WorkspaceService(db)
    return await svc.create(owner_id=actor.id, name=body.name, slug=body.slug)


@router.get("/{workspace_id}", response_model=WorkspaceResponse)
async def get_workspace(
    workspace_id: UUID,
    db: DbSession,
    actor: CurrentActor,
) -> WorkspaceResponse:
    svc = WorkspaceService(db)
    return await svc.get(workspace_id)


@router.put("/{workspace_id}", response_model=WorkspaceResponse)
async def update_workspace(
    workspace_id: UUID,
    body: UpdateWorkspaceRequest,
    db: DbSession,
    actor: CurrentActor,
) -> WorkspaceResponse:
    svc = WorkspaceService(db)
    return await svc.update(workspace_id, name=body.name, settings=body.settings)


@router.delete("/{workspace_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_workspace(
    workspace_id: UUID,
    db: DbSession,
    actor: CurrentActor,
) -> None:
    svc = WorkspaceService(db)
    await svc.delete(workspace_id)


@router.post(
    "/{workspace_id}/members",
    response_model=MemberResponse,
    status_code=status.HTTP_201_CREATED,
)
async def invite_member(
    workspace_id: UUID,
    body: InviteMemberRequest,
    db: DbSession,
    actor: CurrentActor,
) -> MemberResponse:
    svc = WorkspaceService(db)
    return await svc.invite_member(
        workspace_id=workspace_id,
        email=body.email,
        role=body.role,
        actor=actor,
    )


@router.get("/{workspace_id}/members", response_model=list[MemberResponse])
async def list_members(
    workspace_id: UUID,
    db: DbSession,
    actor: CurrentActor,
) -> list[MemberResponse]:
    svc = WorkspaceService(db)
    return await svc.list_members(workspace_id)


@router.put("/{workspace_id}/members/{user_id}", status_code=status.HTTP_200_OK)
async def change_member_role(
    workspace_id: UUID,
    user_id: UUID,
    body: ChangeRoleRequest,
    db: DbSession,
    actor: CurrentActor,
) -> dict:
    svc = WorkspaceService(db)
    await svc.change_role(workspace_id=workspace_id, user_id=user_id, new_role=body.role, actor=actor)
    return {"detail": "Role updated"}


@router.delete("/{workspace_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_member(
    workspace_id: UUID,
    user_id: UUID,
    db: DbSession,
    actor: CurrentActor,
) -> None:
    svc = WorkspaceService(db)
    await svc.remove_member(workspace_id=workspace_id, user_id=user_id, actor=actor)
