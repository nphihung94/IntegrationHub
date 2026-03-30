"""Public API — external app access via registration tokens (no JWT required)."""
from uuid import UUID
from fastapi import APIRouter, Header, HTTPException, status

from app.core.deps import DbSession
from app.schemas.integration_schemas import ExecuteRequest, ExecutionResultResponse
from app.services.integration_service import IntegrationService
from app.services.registration_service import RegistrationService
from app.core.security import ActorContext

router = APIRouter(prefix="/public", tags=["public"])


@router.post(
    "/integrations/{integration_id}/execute",
    response_model=ExecutionResultResponse,
    summary="Execute integration via registration token",
    description=(
        "External apps call this endpoint with their registration token "
        "in the X-Registration-Token header. No JWT required."
    ),
)
async def public_execute(
    integration_id: UUID,
    req: ExecuteRequest,
    db: DbSession,
    x_registration_token: str = Header(..., alias="X-Registration-Token"),
) -> ExecutionResultResponse:
    """Execute an integration as an external registered app."""
    reg_svc = RegistrationService(db)
    registration = await reg_svc.verify_token(integration_id, x_registration_token)
    if not registration:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked registration token",
        )
    # Use the registration's workspace_id — no JWT context
    actor = ActorContext(id=registration.workspace_id, type="external")
    return await IntegrationService(db).execute(
        workspace_id=registration.workspace_id,
        integration_id=integration_id,
        req=req,
        actor=actor,
        triggered_by="external",
        registration_id=registration.id,
    )
