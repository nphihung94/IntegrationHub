"""Pydantic schemas for integration registration endpoints."""
from uuid import UUID
from typing import Optional
from pydantic import BaseModel


class CreateRegistrationRequest(BaseModel):
    app_name: str
    app_url: Optional[str] = None
    description: Optional[str] = None


class RegistrationResponse(BaseModel):
    id: UUID
    integration_id: UUID
    workspace_id: UUID
    app_name: str
    app_url: Optional[str]
    description: Optional[str]
    token_prefix: str
    status: int
    since: int
    last_used: Optional[int]
    # Populated on workspace-wide list (joined from integration)
    integration_name: Optional[str] = None

    model_config = {"from_attributes": True}


class RegistrationCreatedResponse(RegistrationResponse):
    """Returned ONCE at creation — includes the plaintext token. Never stored."""
    token: str
