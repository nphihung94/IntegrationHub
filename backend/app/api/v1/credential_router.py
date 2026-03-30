from uuid import UUID
from fastapi import APIRouter, status
from app.core.deps import DbSession, CurrentActor, WorkspaceId
from app.schemas.credential_schemas import (
    CreateCredentialRequest, UpdateCredentialRequest,
    RotateCredentialRequest, CredentialResponse,
)
from app.services.credential_service import CredentialService

router = APIRouter(prefix="/credentials", tags=["credentials"])


@router.post("", response_model=CredentialResponse, status_code=status.HTTP_201_CREATED)
async def create_credential(
    req: CreateCredentialRequest,
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
):
    return await CredentialService(db).create(workspace_id, req, actor)


@router.get("", response_model=list[CredentialResponse])
async def list_credentials(db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId):
    return await CredentialService(db).list_credentials(workspace_id)


@router.get("/{credential_id}", response_model=CredentialResponse)
async def get_credential(
    credential_id: UUID, db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId
):
    return await CredentialService(db).get_metadata(workspace_id, credential_id)


@router.put("/{credential_id}", response_model=CredentialResponse)
async def update_credential(
    credential_id: UUID,
    req: UpdateCredentialRequest,
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
):
    return await CredentialService(db).update(workspace_id, credential_id, req, actor)


@router.post("/{credential_id}/rotate", response_model=CredentialResponse)
async def rotate_credential(
    credential_id: UUID,
    req: RotateCredentialRequest,
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
):
    return await CredentialService(db).rotate(workspace_id, credential_id, req, actor)


@router.delete("/{credential_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_credential(
    credential_id: UUID, db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId
):
    await CredentialService(db).delete(workspace_id, credential_id, actor)
