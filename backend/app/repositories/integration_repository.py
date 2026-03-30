import time
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import update, cast
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy import func
from app.core.base_repository import BaseRepository
from app.models.integration import Integration
from app.core.constants import STATUS_FAILED


class IntegrationRepository(BaseRepository[Integration]):
    def __init__(self, db: AsyncSession):
        super().__init__(Integration, db)

    async def create(self, workspace_id: UUID, data: dict) -> Integration:
        now = int(time.time())
        obj = Integration(
            workspace_id=workspace_id,
            since=now,
            last_update=now,
            **{k: v for k, v in data.items() if k not in ("since", "last_update")},
        )
        return await super().create(obj)

    async def get_by_id(self, workspace_id: UUID, integration_id: UUID) -> Integration | None:
        return await super().get_by_id(workspace_id, integration_id)

    async def list_all(self, workspace_id: UUID, status_filter: int | None = None) -> list[Integration]:
        return await super().list_all(workspace_id, status=status_filter)

    async def update_integration(self, workspace_id: UUID, integration_id: UUID, **fields) -> Integration | None:
        fields["last_update"] = int(time.time())
        await self.update_fields(workspace_id, integration_id, **fields)
        return await self.get_by_id(workspace_id, integration_id)

    async def update_runtime_data(
        self, workspace_id: UUID, integration_id: UUID, error_count: int, last_executed_at: int
    ) -> None:
        """Update JSONB data field with error_count and last_executed_at using jsonb_set."""
        await self.db.execute(
            update(Integration)
            .where(
                Integration.workspace_id == workspace_id,
                Integration.id == integration_id,
            )
            .values(
                data=func.jsonb_set(
                    func.jsonb_set(
                        Integration.data,
                        cast("{error_count}", JSONB),
                        cast(str(error_count), JSONB),
                    ),
                    cast("{last_executed_at}", JSONB),
                    cast(str(last_executed_at), JSONB),
                ),
                last_update=int(time.time()),
            )
        )

    async def soft_delete(self, workspace_id: UUID, integration_id: UUID) -> None:
        await self.db.execute(
            update(Integration)
            .where(
                Integration.workspace_id == workspace_id,
                Integration.id == integration_id,
            )
            .values(status=STATUS_FAILED, last_update=int(time.time()))
        )
