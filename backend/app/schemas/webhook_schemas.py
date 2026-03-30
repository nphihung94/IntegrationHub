from uuid import UUID
from pydantic import BaseModel


class CreateWebhookEndpointRequest(BaseModel):
    name: str
    integration_id: UUID | None = None


class WebhookEndpointResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    name: str
    url_path: str
    integration_export: dict
    status: int
    created_by: UUID | None
    since: int
    # NO secret_encrypted, NO secret_nonce

    model_config = {"from_attributes": True}


class WebhookEndpointCreatedResponse(WebhookEndpointResponse):
    """Returned ONCE at creation. Includes plaintext secret."""
    secret: str


class InboundWebhookResponse(BaseModel):
    received: bool
    message: str
