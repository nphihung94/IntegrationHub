"""Model for external app registrations on an integration."""
from uuid import UUID, uuid4
from typing import Optional
from sqlalchemy import Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base


class IntegrationRegistration(Base):
    """Tracks external apps that have been granted access to call an integration."""
    __tablename__ = "integration_registrations"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    integration_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False, index=True)
    workspace_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False, index=True)
    app_name: Mapped[str] = mapped_column(String(255), nullable=False)
    app_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # token_prefix: first 8 chars shown in UI so admins can identify tokens
    token_prefix: Mapped[str] = mapped_column(String(16), nullable=False)
    # token_hash: sha256(token) for secure verification — plaintext never stored
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    since: Mapped[int] = mapped_column(Integer, nullable=False)
    last_used: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
