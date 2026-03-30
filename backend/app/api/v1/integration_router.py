"""Integration API routes — CRUD + execute/test/pause/resume + registrations."""
from uuid import UUID
from typing import Optional
from fastapi import APIRouter, Query

from app.core.deps import DbSession, CurrentActor, WorkspaceId
from app.schemas.integration_schemas import (
    CreateIntegrationRequest, UpdateIntegrationRequest,
    ExecuteRequest, IntegrationResponse, ExecutionResultResponse,
)
from app.schemas.registration_schemas import (
    CreateRegistrationRequest, RegistrationResponse, RegistrationCreatedResponse,
)
from app.services.integration_service import IntegrationService
from app.services.registration_service import RegistrationService
from app.core.constants import STATUS_PAUSED, STATUS_ACTIVE

router = APIRouter(prefix="/integrations", tags=["integrations"])


@router.post("", response_model=IntegrationResponse, status_code=201)
async def create_integration(
    req: CreateIntegrationRequest, db: DbSession,
    actor: CurrentActor, workspace_id: WorkspaceId,
):
    return await IntegrationService(db).create(workspace_id, req, actor)


@router.get("", response_model=list[IntegrationResponse])
async def list_integrations(
    db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId,
    status_filter: Optional[int] = Query(None),
):
    return await IntegrationService(db).list_integrations(workspace_id, status_filter)


@router.get("/{integration_id}", response_model=IntegrationResponse)
async def get_integration(
    integration_id: UUID, db: DbSession,
    actor: CurrentActor, workspace_id: WorkspaceId,
):
    return await IntegrationService(db).get(workspace_id, integration_id)


@router.put("/{integration_id}", response_model=IntegrationResponse)
async def update_integration(
    integration_id: UUID, req: UpdateIntegrationRequest,
    db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId,
):
    return await IntegrationService(db).update(workspace_id, integration_id, req, actor)


@router.delete("/{integration_id}", status_code=204)
async def delete_integration(
    integration_id: UUID, db: DbSession,
    actor: CurrentActor, workspace_id: WorkspaceId,
):
    await IntegrationService(db).delete(workspace_id, integration_id)


@router.post("/{integration_id}/execute", response_model=ExecutionResultResponse)
async def execute_integration(
    integration_id: UUID, req: ExecuteRequest,
    db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId,
):
    return await IntegrationService(db).execute(workspace_id, integration_id, req, actor, triggered_by="api")


@router.post("/{integration_id}/test", response_model=ExecutionResultResponse)
async def test_integration(
    integration_id: UUID, req: ExecuteRequest,
    db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId,
):
    return await IntegrationService(db).execute(workspace_id, integration_id, req, actor, triggered_by="manual")


@router.post("/{integration_id}/pause", response_model=IntegrationResponse)
async def pause_integration(
    integration_id: UUID, db: DbSession,
    actor: CurrentActor, workspace_id: WorkspaceId,
):
    return await IntegrationService(db).set_status(workspace_id, integration_id, STATUS_PAUSED)


@router.post("/{integration_id}/resume", response_model=IntegrationResponse)
async def resume_integration(
    integration_id: UUID, db: DbSession,
    actor: CurrentActor, workspace_id: WorkspaceId,
):
    return await IntegrationService(db).set_status(workspace_id, integration_id, STATUS_ACTIVE)


# ── Registration endpoints ────────────────────────────────────────────────────

@router.post("/{integration_id}/registrations", response_model=RegistrationCreatedResponse, status_code=201)
async def create_registration(
    integration_id: UUID, req: CreateRegistrationRequest,
    db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId,
):
    """Register an external app to use this integration. Returns a one-time token."""
    return await RegistrationService(db).create(workspace_id, integration_id, req)


@router.get("/{integration_id}/registrations", response_model=list[RegistrationResponse])
async def list_registrations(
    integration_id: UUID, db: DbSession,
    actor: CurrentActor, workspace_id: WorkspaceId,
):
    """List all external app registrations for this integration."""
    return await RegistrationService(db).list_registrations(workspace_id, integration_id)


@router.delete("/{integration_id}/registrations/{registration_id}", status_code=204)
async def revoke_registration(
    integration_id: UUID, registration_id: UUID,
    db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId,
):
    """Revoke an external app's access token."""
    await RegistrationService(db).revoke(workspace_id, integration_id, registration_id)
