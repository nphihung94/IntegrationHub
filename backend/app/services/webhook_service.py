"""
Webhook endpoint management + inbound routing.
Secrets stored as AES-256-GCM encrypted — decrypted at verification time for HMAC.
"""
import secrets as py_secrets
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, BackgroundTasks

from app.repositories.webhook_endpoint_repository import WebhookEndpointRepository
from app.schemas.webhook_schemas import (
    CreateWebhookEndpointRequest,
    WebhookEndpointResponse,
    WebhookEndpointCreatedResponse,
)
from app.core.encryption import encrypt, decrypt
from app.core.webhook_signature import generate_secret, verify_signature
from app.core.security import ActorContext
from app.core.constants import STATUS_ACTIVE


class WebhookService:
    def __init__(self, db: AsyncSession):
        self.repo = WebhookEndpointRepository(db)
        self.db = db

    async def create_endpoint(
        self,
        workspace_id: UUID,
        req: CreateWebhookEndpointRequest,
        actor: ActorContext,
    ) -> WebhookEndpointCreatedResponse:
        # Generate URL path and signing secret
        url_path = f"/webhooks/{py_secrets.token_urlsafe(32)}"
        plain_secret = generate_secret()

        # Encrypt secret with AES-256-GCM (must be recoverable for HMAC)
        key_version = 1
        secret_ciphertext, secret_nonce = encrypt(plain_secret, key_version)

        # Build integration export (denormalized)
        integration_export = {}
        if req.integration_id:
            integration_export = {"id": str(req.integration_id)}

        endpoint = await self.repo.create(
            workspace_id=workspace_id,
            name=req.name,
            integration_id=req.integration_id,
            integration_export=integration_export,
            url_path=url_path,
            secret_encrypted=secret_ciphertext,
            secret_nonce=secret_nonce,
            secret_key_version=key_version,
            created_by=actor.id,
        )
        await self.db.commit()
        # TODO Phase 6: audit_log(webhook_endpoint.create)

        resp = WebhookEndpointResponse.model_validate(endpoint)
        return WebhookEndpointCreatedResponse(**resp.model_dump(), secret=plain_secret)

    async def list_endpoints(self, workspace_id: UUID) -> list[WebhookEndpointResponse]:
        items = await self.repo.list_all(workspace_id)
        return [WebhookEndpointResponse.model_validate(e) for e in items]

    async def get_endpoint(
        self, workspace_id: UUID, endpoint_id: UUID
    ) -> WebhookEndpointResponse:
        obj = await self.repo.get_by_id(workspace_id, endpoint_id)
        if not obj:
            raise HTTPException(status_code=404, detail="Webhook endpoint not found")
        return WebhookEndpointResponse.model_validate(obj)

    async def disable_endpoint(self, workspace_id: UUID, endpoint_id: UUID) -> None:
        obj = await self.repo.get_by_id(workspace_id, endpoint_id)
        if not obj:
            raise HTTPException(status_code=404, detail="Webhook endpoint not found")
        await self.repo.disable(workspace_id, endpoint_id)
        await self.db.commit()

    async def delete_endpoint(self, workspace_id: UUID, endpoint_id: UUID) -> None:
        obj = await self.repo.get_by_id(workspace_id, endpoint_id)
        if not obj:
            raise HTTPException(status_code=404, detail="Webhook endpoint not found")
        await self.repo.delete_record(workspace_id, endpoint_id)
        await self.db.commit()

    async def receive_webhook(
        self,
        url_path: str,
        signature_header: str | None,
        body: bytes,
        background_tasks: BackgroundTasks,
        db: AsyncSession,
    ) -> dict:
        """
        Inbound webhook handler.
        Returns 200 immediately; integration execution via BackgroundTask [RT#4].
        """
        endpoint = await self.repo.get_by_url_path(url_path)
        if not endpoint or endpoint.status != STATUS_ACTIVE:
            raise HTTPException(status_code=404, detail="Webhook endpoint not found")

        # Verify HMAC signature if secret is set
        if endpoint.secret_encrypted and signature_header:
            plain_secret = decrypt(
                endpoint.secret_encrypted,
                endpoint.secret_nonce,
                endpoint.secret_key_version,
            )
            if not verify_signature(signature_header, plain_secret, body):
                # TODO Phase 6: log as skipped
                raise HTTPException(status_code=401, detail="Invalid webhook signature")
        elif endpoint.secret_encrypted and not signature_header:
            raise HTTPException(
                status_code=401, detail="Missing X-Hub-Signature-256 header"
            )

        # Route to integration via BackgroundTask [RT#4] — respond 200 immediately
        if endpoint.integration_id:
            background_tasks.add_task(
                _execute_integration_background,
                workspace_id=endpoint.workspace_id,
                integration_id=endpoint.integration_id,
                payload=body.decode("utf-8", errors="replace"),
                db=db,
            )

        return {"received": True, "message": "Webhook accepted"}


async def _execute_integration_background(
    workspace_id: UUID, integration_id: UUID, payload: str, db: AsyncSession
) -> None:
    """Background task: route webhook payload to integration."""
    try:
        import json
        from app.services.integration_service import IntegrationService
        from app.schemas.integration_schemas import ExecuteRequest

        try:
            payload_dict = json.loads(payload)
        except Exception:
            payload_dict = {"raw": payload}

        actor = ActorContext(id=None, type="webhook")
        svc = IntegrationService(db)
        req = ExecuteRequest(method="POST", path="", payload=payload_dict)
        await svc.execute(workspace_id, integration_id, req, actor, triggered_by="webhook")
        await db.commit()
    except Exception:
        pass  # TODO Phase 6: log failure
