"""Pydantic v2 schemas for workspace and member endpoints."""
from uuid import UUID
from pydantic import BaseModel, EmailStr, field_validator
import re


class CreateWorkspaceRequest(BaseModel):
    name: str
    slug: str

    @field_validator("slug")
    @classmethod
    def slug_format(cls, v: str) -> str:
        if not re.match(r"^[a-z0-9-]+$", v):
            raise ValueError("Slug must contain only lowercase letters, digits, and hyphens")
        return v


class UpdateWorkspaceRequest(BaseModel):
    name: str | None = None
    settings: dict | None = None


class WorkspaceResponse(BaseModel):
    id: UUID
    name: str
    slug: str
    owner_id: UUID
    plan: str
    status: int
    since: int

    model_config = {"from_attributes": True}


class InviteMemberRequest(BaseModel):
    email: EmailStr
    role: int

    @field_validator("role")
    @classmethod
    def role_range(cls, v: int) -> int:
        if not (0 <= v <= 10):
            raise ValueError("Role must be between 0 and 10")
        return v


class MemberResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    user_id: UUID
    user_export: dict
    role: int
    since: int

    model_config = {"from_attributes": True}


class ChangeRoleRequest(BaseModel):
    role: int

    @field_validator("role")
    @classmethod
    def role_range(cls, v: int) -> int:
        # max 9 — owner (10) set only at creation
        if not (0 <= v <= 9):
            raise ValueError("Role must be between 0 and 9")
        return v
