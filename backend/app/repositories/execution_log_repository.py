"""Execution log repository — append-only, no update/delete methods."""
import time
from uuid import UUID, uuid4
from typing import Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.execution_log import ExecutionLog


class ExecutionLogRepository:
    """Append-only — no update/delete operations."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        workspace_id: UUID,
        integration_id: UUID | None,
        integration_export: dict,
        webhook_endpoint_id: UUID | None,
        triggered_by: str,
        trigger_actor_id: UUID | None,
        method: str | None,
        url: str | None,
        request_headers: Any,
        request_body: Any,
        response_status: int | None,
        response_headers: Any,
        response_body: Any,
        duration_ms: int | None,
        status: int,
        error_message: str | None,
        registration_id: UUID | None = None,
    ) -> ExecutionLog:
        log = ExecutionLog(
            id=uuid4(),
            workspace_id=workspace_id,
            integration_id=integration_id,
            integration_export=integration_export,
            webhook_endpoint_id=webhook_endpoint_id,
            registration_id=registration_id,
            triggered_by=triggered_by,
            trigger_actor_id=trigger_actor_id,
            method=method,
            url=url,
            request_headers=request_headers,
            request_body=request_body,
            response_status=response_status,
            response_headers=response_headers,
            response_body=response_body,
            duration_ms=duration_ms,
            status=status,
            error_message=error_message,
            since=int(time.time()),
        )
        self.db.add(log)
        await self.db.flush()
        await self.db.refresh(log)
        return log

    async def get_by_id(self, workspace_id: UUID, log_id: UUID) -> ExecutionLog | None:
        result = await self.db.execute(
            select(ExecutionLog).where(
                ExecutionLog.workspace_id == workspace_id,
                ExecutionLog.id == log_id,
            )
        )
        return result.scalar_one_or_none()

    async def query(
        self,
        workspace_id: UUID,
        integration_id: UUID | None = None,
        status_filter: int | None = None,
        from_ts: int | None = None,
        to_ts: int | None = None,
        cursor: str | None = None,
        limit: int = 50,
    ) -> tuple[list[ExecutionLog], str | None]:
        limit = min(limit, 100)
        q = select(ExecutionLog).where(ExecutionLog.workspace_id == workspace_id)
        if integration_id:
            q = q.where(ExecutionLog.integration_id == integration_id)
        if status_filter is not None:
            q = q.where(ExecutionLog.status == status_filter)
        if from_ts:
            q = q.where(ExecutionLog.since >= from_ts)
        if to_ts:
            q = q.where(ExecutionLog.since <= to_ts)
        if cursor:
            try:
                parts = cursor.split("_", 1)
                cur_since, cur_id = int(parts[0]), UUID(parts[1])
                q = q.where(
                    (ExecutionLog.since < cur_since)
                    | ((ExecutionLog.since == cur_since) & (ExecutionLog.id < cur_id))
                )
            except Exception:
                pass
        q = q.order_by(ExecutionLog.since.desc(), ExecutionLog.id.desc()).limit(limit + 1)
        result = await self.db.execute(q)
        items = list(result.scalars().all())
        next_cursor = None
        if len(items) > limit:
            items = items[:limit]
            last = items[-1]
            next_cursor = f"{last.since}_{last.id.hex}"
        return items, next_cursor
