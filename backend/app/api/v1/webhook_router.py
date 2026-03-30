from uuid import UUID
from fastapi import APIRouter
from app.core.deps import DbSession, CurrentActor, WorkspaceId
from app.schemas.webhook_schemas import (
    CreateWebhookEndpointRequest,
    WebhookEndpointResponse,
    WebhookEndpointCreatedResponse,
)
from app.services.webhook_service import WebhookService

router = APIRouter(prefix="/webhook-endpoints", tags=["webhook-endpoints"])


@router.post("", response_model=WebhookEndpointCreatedResponse, status_code=201)
async def create_endpoint(
    req: CreateWebhookEndpointRequest,
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
):
    return await WebhookService(db).create_endpoint(workspace_id, req, actor)


@router.get("", response_model=list[WebhookEndpointResponse])
async def list_endpoints(db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId):
    return await WebhookService(db).list_endpoints(workspace_id)


@router.get("/{endpoint_id}", response_model=WebhookEndpointResponse)
async def get_endpoint(
    endpoint_id: UUID, db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId
):
    return await WebhookService(db).get_endpoint(workspace_id, endpoint_id)


@router.put("/{endpoint_id}/disable", status_code=204)
async def disable_endpoint(
    endpoint_id: UUID, db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId
):
    await WebhookService(db).disable_endpoint(workspace_id, endpoint_id)


@router.delete("/{endpoint_id}", status_code=204)
async def delete_endpoint(
    endpoint_id: UUID, db: DbSession, actor: CurrentActor, workspace_id: WorkspaceId
):
    await WebhookService(db).delete_endpoint(workspace_id, endpoint_id)
