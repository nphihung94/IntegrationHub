import time
from uuid import UUID, uuid4
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.core.base_repository import BaseRepository
from app.models.webhook_endpoint import WebhookEndpoint
from app.core.constants import STATUS_ACTIVE, STATUS_PAUSED


class WebhookEndpointRepository(BaseRepository[WebhookEndpoint]):
    def __init__(self, db: AsyncSession):
        super().__init__(WebhookEndpoint, db)

    async def create(
        self,
        workspace_id: UUID,
        name: str,
        integration_id: UUID | None,
        integration_export: dict,
        url_path: str,
        secret_encrypted: str,
        secret_nonce: str,
        secret_key_version: int,
        created_by: UUID | None,
    ) -> WebhookEndpoint:
        now = int(time.time())
        obj = WebhookEndpoint(
            id=uuid4(),
            workspace_id=workspace_id,
            name=name,
            integration_id=integration_id,
            integration_export=integration_export,
            url_path=url_path,
            secret_encrypted=secret_encrypted,
            secret_nonce=secret_nonce,
            secret_key_version=secret_key_version,
            status=STATUS_ACTIVE,
            created_by=created_by,
            since=now,
        )
        return await super().create(obj)

    async def get_by_url_path(self, url_path: str) -> WebhookEndpoint | None:
        """Public lookup — no workspace_id filter (url_path is globally unique)."""
        result = await self.db.execute(
            select(WebhookEndpoint).where(WebhookEndpoint.url_path == url_path)
        )
        return result.scalar_one_or_none()

    async def disable(self, workspace_id: UUID, endpoint_id: UUID) -> None:
        await self.db.execute(
            update(WebhookEndpoint)
            .where(
                WebhookEndpoint.workspace_id == workspace_id,
                WebhookEndpoint.id == endpoint_id,
            )
            .values(status=STATUS_PAUSED)
        )
