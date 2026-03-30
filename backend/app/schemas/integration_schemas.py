from uuid import UUID
from typing import Any, Optional
from pydantic import BaseModel, field_validator

VALID_INTEGRATION_TYPES = {"rest_api", "oauth2_app", "webhook_outbound", "internal"}
VALID_AUTH_METHODS = {"jwt", "oauth2", "api_key", "basic", "none"}
VALID_METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE"}


class IntegrationConfig(BaseModel):
    base_url: str
    default_headers: dict[str, str] = {}
    timeout_ms: int = 10000
    retry_count: int = 3


class CreateIntegrationRequest(BaseModel):
    name: str
    description: Optional[str] = None
    type: str
    auth_method: str
    config: IntegrationConfig
    credential_id: Optional[UUID] = None
    transform_script: Optional[str] = None  # deferred no-op in v1

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        if v not in VALID_INTEGRATION_TYPES:
            raise ValueError("Invalid type")
        return v

    @field_validator("auth_method")
    @classmethod
    def validate_auth(cls, v: str) -> str:
        if v not in VALID_AUTH_METHODS:
            raise ValueError("Invalid auth_method")
        return v


class UpdateIntegrationRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    config: Optional[IntegrationConfig] = None
    credential_id: Optional[UUID] = None
    transform_script: Optional[str] = None


class ExecuteRequest(BaseModel):
    method: str = "POST"
    path: str = ""
    payload: dict[str, Any] = {}
    headers: dict[str, str] = {}

    @field_validator("method")
    @classmethod
    def validate_method(cls, v: str) -> str:
        if v.upper() not in VALID_METHODS:
            raise ValueError("Invalid method")
        return v.upper()


class IntegrationResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    name: str
    description: Optional[str]
    type: str
    auth_method: str
    config: dict[str, Any]
    credential_id: Optional[UUID]
    credential_export: dict[str, Any]
    data: dict[str, Any]
    status: int
    created_by: Optional[UUID]
    since: int
    last_update: int

    model_config = {"from_attributes": True}


class ExecutionResultResponse(BaseModel):
    status: int  # STATUS_DONE=10 or STATUS_FAILED=-10
    response_status: Optional[int]
    response_body: Any
    duration_ms: int
    error_message: Optional[str] = None
