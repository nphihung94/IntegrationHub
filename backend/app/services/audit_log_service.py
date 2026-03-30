"""Audit log service — append-only record of all mutations."""
from uuid import UUID
from typing import Any
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.audit_log_repository import AuditLogRepository
from app.schemas.log_schemas import AuditLogResponse
from app.core.masking import mask_body
from app.core.security import ActorContext


class AuditLogService:
    def __init__(self, db: AsyncSession):
        self.repo = AuditLogRepository(db)
        self.db = db

    async def log_audit(
        self,
        workspace_id: UUID,
        actor: ActorContext,
        action: str,
        resource_type: str,
        resource_id: UUID | None,
        diff: Any = None,
        ip_address: str | None = None,
        user_agent: str | None = None,
    ) -> None:
        actor_export = {"id": str(actor.id) if actor.id else None, "type": actor.type}
        masked_diff = mask_body(diff) if diff else None
        await self.repo.create(
            workspace_id=workspace_id,
            actor_id=actor.id,
            actor_export=actor_export,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            diff=masked_diff,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        await self.db.commit()

    async def query_audit_logs(
        self,
        workspace_id: UUID,
        resource_type: str | None = None,
        actor_id: UUID | None = None,
        cursor: str | None = None,
        limit: int = 50,
    ) -> tuple[list[AuditLogResponse], str | None]:
        items, next_cursor = await self.repo.query(
            workspace_id, resource_type, actor_id, cursor, limit
        )
        return [AuditLogResponse.model_validate(i) for i in items], next_cursor
