"""Audit log repository — append-only, no update/delete methods."""
import time
from uuid import UUID, uuid4
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.audit_log import AuditLog


class AuditLogRepository:
    """Append-only — no update/delete operations."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        workspace_id: UUID,
        actor_id: UUID | None,
        actor_export: dict,
        action: str,
        resource_type: str,
        resource_id: UUID | None,
        diff: dict | None,
        ip_address: str | None,
        user_agent: str | None,
    ) -> AuditLog:
        log = AuditLog(
            id=uuid4(),
            workspace_id=workspace_id,
            actor_id=actor_id,
            actor_export=actor_export,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            diff=diff,
            ip_address=ip_address,
            user_agent=user_agent,
            since=int(time.time()),
        )
        self.db.add(log)
        await self.db.flush()
        await self.db.refresh(log)
        return log

    async def query(
        self,
        workspace_id: UUID,
        resource_type: str | None = None,
        actor_id: UUID | None = None,
        cursor: str | None = None,
        limit: int = 50,
    ) -> tuple[list[AuditLog], str | None]:
        limit = min(limit, 100)
        q = select(AuditLog).where(AuditLog.workspace_id == workspace_id)
        if resource_type:
            q = q.where(AuditLog.resource_type == resource_type)
        if actor_id:
            q = q.where(AuditLog.actor_id == actor_id)
        if cursor:
            try:
                parts = cursor.split("_", 1)
                cur_since, cur_id = int(parts[0]), UUID(parts[1])
                q = q.where(
                    (AuditLog.since < cur_since)
                    | ((AuditLog.since == cur_since) & (AuditLog.id < cur_id))
                )
            except Exception:
                pass
        q = q.order_by(AuditLog.since.desc(), AuditLog.id.desc()).limit(limit + 1)
        result = await self.db.execute(q)
        items = list(result.scalars().all())
        next_cursor = None
        if len(items) > limit:
            items = items[:limit]
            last = items[-1]
            next_cursor = f"{last.since}_{last.id.hex}"
        return items, next_cursor
