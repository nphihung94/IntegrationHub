from uuid import UUID
from typing import Any
from pydantic import BaseModel


class ExecutionLogResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    integration_id: UUID | None
    integration_export: dict
    webhook_endpoint_id: UUID | None
    triggered_by: str
    trigger_actor_id: UUID | None
    method: str | None
    url: str | None
    request_headers: Any
    request_body: Any
    response_status: int | None
    response_headers: Any
    response_body: Any
    duration_ms: int | None
    status: int
    error_message: str | None
    since: int
    model_config = {"from_attributes": True}


class AuditLogResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    actor_id: UUID | None
    actor_export: dict
    action: str
    resource_type: str
    resource_id: UUID | None
    diff: Any
    ip_address: str | None
    user_agent: str | None
    since: int
    model_config = {"from_attributes": True}


class LogCursor(BaseModel):
    next_cursor: str | None
    items: list


class StreamTicketResponse(BaseModel):
    ticket: str
    expires_in: int = 30
