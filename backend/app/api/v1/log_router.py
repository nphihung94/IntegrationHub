"""Log query + SSE streaming endpoints."""
import json
import asyncio
import secrets
from uuid import UUID
from typing import Optional, AsyncGenerator

from fastapi import APIRouter, Depends, Request, Query, HTTPException
from fastapi.responses import StreamingResponse
import redis.asyncio as aioredis

from app.core.deps import DbSession, CurrentActor, WorkspaceId
from app.core.config import settings
from app.services.log_trace_service import LogTraceService
from app.services.audit_log_service import AuditLogService
from app.schemas.log_schemas import (
    ExecutionLogResponse, AuditLogResponse, StreamTicketResponse,
)

router = APIRouter(prefix="/logs", tags=["logs"])


async def _get_redis() -> aioredis.Redis:
    return aioredis.from_url(settings.REDIS_URL, decode_responses=True)


@router.get("/executions", response_model=dict)
async def query_execution_logs(
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
    integration_id: Optional[UUID] = Query(None),
    status_filter: Optional[int] = Query(None),
    from_ts: Optional[int] = Query(None),
    to_ts: Optional[int] = Query(None),
    cursor: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=100),
):
    items, next_cursor = await LogTraceService(db).query_execution_logs(
        workspace_id, integration_id, status_filter, from_ts, to_ts, cursor, limit
    )
    return {"items": [i.model_dump() for i in items], "next_cursor": next_cursor}


@router.get("/executions/{log_id}", response_model=ExecutionLogResponse)
async def get_execution_log(
    log_id: UUID,
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
):
    return await LogTraceService(db).get_execution_log(workspace_id, log_id)


@router.get("/audit", response_model=dict)
async def query_audit_logs(
    db: DbSession,
    actor: CurrentActor,
    workspace_id: WorkspaceId,
    resource_type: Optional[str] = Query(None),
    actor_id: Optional[UUID] = Query(None),
    cursor: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=100),
):
    items, next_cursor = await AuditLogService(db).query_audit_logs(
        workspace_id, resource_type, actor_id, cursor, limit
    )
    return {"items": [i.model_dump() for i in items], "next_cursor": next_cursor}


@router.post("/stream-ticket", response_model=StreamTicketResponse)
async def create_stream_ticket(actor: CurrentActor, workspace_id: WorkspaceId):
    """Issue a 30s single-use SSE ticket. Access token stays off the URL [RT#1]."""
    ticket = secrets.token_urlsafe(32)
    r = await _get_redis()
    try:
        await r.setex(f"sse_ticket:{ticket}", 30, str(workspace_id))
    finally:
        await r.aclose()
    return StreamTicketResponse(ticket=ticket, expires_in=30)


@router.get("/stream")
async def stream_logs(request: Request, ticket: str = Query(...)):
    """SSE stream — validate+discard ticket atomically, then stream new execution logs."""
    r = await _get_redis()
    try:
        key = f"sse_ticket:{ticket}"
        workspace_id_str = await r.getdel(key)  # atomic get+delete (single-use)
    finally:
        await r.aclose()

    if not workspace_id_str:
        raise HTTPException(status_code=401, detail="Invalid or expired SSE ticket")

    workspace_id = UUID(workspace_id_str)

    async def event_generator() -> AsyncGenerator[str, None]:
        from app.core.db import AsyncSessionLocal
        from app.repositories.execution_log_repository import ExecutionLogRepository
        from app.schemas.log_schemas import ExecutionLogResponse as LogResp

        last_seen_since = 0
        try:
            while True:
                if await request.is_disconnected():
                    break
                async with AsyncSessionLocal() as db:
                    repo = ExecutionLogRepository(db)
                    from_ts = last_seen_since + 1 if last_seen_since else None
                    items, _ = await repo.query(
                        workspace_id, from_ts=from_ts, limit=20
                    )
                    if items:
                        last_seen_since = items[0].since
                        for item in reversed(items):
                            log_resp = LogResp.model_validate(item)
                            payload = json.dumps(log_resp.model_dump(), default=str)
                            yield f"event: execution_log\ndata: {payload}\n\n"
                await asyncio.sleep(2)
        except asyncio.CancelledError:
            pass

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
