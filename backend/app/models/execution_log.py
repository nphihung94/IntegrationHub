from uuid import UUID, uuid4
from typing import Optional
from sqlalchemy import Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID as PGUUID, JSONB, INET
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base


class ExecutionLog(Base):
    """Append-only execution log — no last_update, no UPDATE/DELETE."""

    __tablename__ = "execution_logs"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    workspace_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False)
    integration_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), nullable=True)
    integration_export: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    webhook_endpoint_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), nullable=True)
    # registration_id set when triggered by an external app via registration token
    registration_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), nullable=True, index=True)
    triggered_by: Mapped[str] = mapped_column(String(50), nullable=False)
    trigger_actor_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), nullable=True)
    method: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    request_headers: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    request_body: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    response_status: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    response_headers: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    response_body: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    duration_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    status: Mapped[int] = mapped_column(Integer, nullable=False)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    since: Mapped[int] = mapped_column(Integer, nullable=False)
