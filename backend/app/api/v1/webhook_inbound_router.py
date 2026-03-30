"""
Inbound webhook handler — PUBLIC, no auth.
Security relies on HMAC-SHA256 signature + url_path unguessability.
"""
from fastapi import APIRouter, Request, BackgroundTasks, Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.db import get_db
from app.schemas.webhook_schemas import InboundWebhookResponse
from app.services.webhook_service import WebhookService

# NOTE: This router is mounted at root level (no /api/v1 prefix) in main.py
inbound_router = APIRouter(tags=["webhook-inbound"])


@inbound_router.post("/webhooks/{url_path}", response_model=InboundWebhookResponse)
async def receive_webhook(
    url_path: str,
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    x_hub_signature_256: str | None = Header(default=None, alias="X-Hub-Signature-256"),
):
    body = await request.body()
    result = await WebhookService(db).receive_webhook(
        url_path=url_path,
        signature_header=x_hub_signature_256,
        body=body,
        background_tasks=background_tasks,
        db=db,
    )
    return InboundWebhookResponse(received=result["received"], message=result["message"])
