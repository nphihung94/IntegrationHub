from uuid import UUID
from pydantic import BaseModel, field_validator
from typing import Any


VALID_CRED_TYPES = {"api_key", "oauth2", "jwt", "basic", "custom"}


class CreateCredentialRequest(BaseModel):
    name: str
    type: str
    values: dict[str, Any]  # Raw values — encrypted before storage, never returned
    metadata: dict[str, Any] = {}

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        if v not in VALID_CRED_TYPES:
            raise ValueError(f"type must be one of {VALID_CRED_TYPES}")
        return v


class UpdateCredentialRequest(BaseModel):
    name: str | None = None
    values: dict[str, Any] | None = None
    metadata: dict[str, Any] | None = None


class RotateCredentialRequest(BaseModel):
    new_values: dict[str, Any]


class CredentialResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    name: str
    type: str
    status: int
    key_version: int
    # ORM attribute is 'meta'; aliased here to 'metadata' for API consumers
    metadata: dict[str, Any] = {}
    created_by: UUID | None
    since: int
    last_update: int
    # NEVER include: encrypted_data, nonce

    model_config = {"from_attributes": True, "populate_by_name": True}

    @classmethod
    def model_validate(cls, obj, **kwargs):
        """Map ORM attribute 'meta' → schema field 'metadata'."""
        if hasattr(obj, "meta") and not isinstance(obj, dict):
            data = {
                "id": obj.id,
                "workspace_id": obj.workspace_id,
                "name": obj.name,
                "type": obj.type,
                "status": obj.status,
                "key_version": obj.key_version,
                "metadata": obj.meta if obj.meta is not None else {},
                "created_by": obj.created_by,
                "since": obj.since,
                "last_update": obj.last_update,
            }
            return cls(**data)
        return super().model_validate(obj, **kwargs)
