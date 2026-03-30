"""Registration router — workspace-level registration management."""
from uuid import UUID
from fastapi import APIRouter, Query

from app.core.deps import DbSession, CurrentActor, WorkspaceId
from app.schemas.registration_schemas import RegistrationResponse
from app.schemas.log_schemas import ExecutionLogResponse
from app.services.registration_service import RegistrationService

router = APIRouter(prefix="/registrations", tags=["registrations"])


@router.get("", response_model=list[RegistrationResponse])
async def list_all_registrations(
    db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId,
) -> list[RegistrationResponse]:
    """List all external app registrations across the workspace."""
    return await RegistrationService(db).list_all_for_workspace(workspace_id)


@router.get("/{registration_id}/logs", response_model=list[ExecutionLogResponse])
async def get_registration_logs(
    registration_id: UUID,
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
    limit: int = Query(50, ge=1, le=200),
) -> list[ExecutionLogResponse]:
    """Get execution logs triggered by a specific registration token."""
    return await RegistrationService(db).get_logs(workspace_id, registration_id, limit)
