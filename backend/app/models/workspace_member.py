from uuid import UUID, uuid4
from sqlalchemy import Integer, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PGUUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column
from app.core.db import Base


class WorkspaceMember(Base):
    __tablename__ = "workspace_members"
    __table_args__ = (UniqueConstraint("workspace_id", "user_id"),)

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    workspace_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False)
    user_id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), nullable=False)
    user_export: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    role: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    since: Mapped[int] = mapped_column(Integer, nullable=False)
