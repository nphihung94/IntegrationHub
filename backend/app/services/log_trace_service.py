"""Execution log service — mask, truncate, write. Append-only."""
from uuid import UUID
from typing import Any
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.repositories.execution_log_repository import ExecutionLogRepository
from app.schemas.log_schemas import ExecutionLogResponse
from app.core.masking import mask_headers, mask_body, truncate_body, safe_parse_json


class LogTraceService:
    def __init__(self, db: AsyncSession):
        self.repo = ExecutionLogRepository(db)
        self.db = db

    async def log_execution(
        self,
        workspace_id: UUID,
        integration_id: UUID | None,
        integration_export: dict,
        webhook_endpoint_id: UUID | None,
        triggered_by: str,
        actor_id: UUID | None,
        method: str | None,
        url: str | None,
        request_headers: dict | None,
        request_body: Any,
        response_status: int | None,
        response_headers: dict | None,
        response_body: Any,
        duration_ms: int | None,
        status: int,
        error_message: str | None,
        registration_id: UUID | None = None,
    ) -> ExecutionLogResponse:
        # Mask BEFORE writing to DB
        masked_req_headers = mask_headers(request_headers or {})
        masked_resp_headers = mask_headers(response_headers or {})
        masked_req_body = mask_body(safe_parse_json(request_body))
        raw_resp = response_body if isinstance(response_body, str) else str(response_body or "")
        masked_resp_body = mask_body(safe_parse_json(truncate_body(raw_resp)))
        log = await self.repo.create(
            workspace_id=workspace_id,
            integration_id=integration_id,
            integration_export=integration_export,
            webhook_endpoint_id=webhook_endpoint_id,
            registration_id=registration_id,
            triggered_by=triggered_by,
            trigger_actor_id=actor_id,
            method=method,
            url=url,
            request_headers=masked_req_headers,
            request_body=masked_req_body,
            response_status=response_status,
            response_headers=masked_resp_headers,
            response_body=masked_resp_body,
            duration_ms=duration_ms,
            status=status,
            error_message=error_message,
        )
        await self.db.commit()
        return ExecutionLogResponse.model_validate(log)

    async def get_execution_log(self, workspace_id: UUID, log_id: UUID) -> ExecutionLogResponse:
        log = await self.repo.get_by_id(workspace_id, log_id)
        if not log:
            raise HTTPException(status_code=404, detail="Execution log not found")
        return ExecutionLogResponse.model_validate(log)

    async def query_execution_logs(
        self,
        workspace_id: UUID,
        integration_id: UUID | None = None,
        status_filter: int | None = None,
        from_ts: int | None = None,
        to_ts: int | None = None,
        cursor: str | None = None,
        limit: int = 50,
    ) -> tuple[list[ExecutionLogResponse], str | None]:
        items, next_cursor = await self.repo.query(
            workspace_id, integration_id, status_filter, from_ts, to_ts, cursor, limit
        )
        return [ExecutionLogResponse.model_validate(i) for i in items], next_cursor
