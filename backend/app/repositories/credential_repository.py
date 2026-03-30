import time
from uuid import UUID, uuid4
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.core.base_repository import BaseRepository
from app.models.credential import Credential
from app.core.constants import STATUS_ACTIVE, STATUS_FAILED


class CredentialRepository(BaseRepository[Credential]):
    def __init__(self, db: AsyncSession):
        super().__init__(Credential, db)

    async def create(
        self,
        workspace_id: UUID,
        name: str,
        cred_type: str,
        encrypted_data: str,
        nonce: str,
        key_version: int,
        metadata: dict,
        created_by: UUID | None,
    ) -> Credential:
        now = int(time.time())
        cred = Credential(
            id=uuid4(),
            workspace_id=workspace_id,
            name=name,
            type=cred_type,
            encrypted_data=encrypted_data,
            nonce=nonce,
            key_version=key_version,
            status=STATUS_ACTIVE,
            meta=metadata,
            created_by=created_by,
            since=now,
            last_update=now,
        )
        return await super().create(cred)

    async def get_with_secrets(self, workspace_id: UUID, credential_id: UUID) -> Credential | None:
        """Get credential including encrypted_data for decrypt. Workspace-scoped."""
        result = await self.db.execute(
            select(Credential).where(
                Credential.workspace_id == workspace_id,
                Credential.id == credential_id,
            )
        )
        return result.scalar_one_or_none()

    async def soft_delete(self, workspace_id: UUID, credential_id: UUID) -> None:
        now = int(time.time())
        await self.db.execute(
            update(Credential)
            .where(Credential.workspace_id == workspace_id, Credential.id == credential_id)
            .values(status=STATUS_FAILED, last_update=now)
        )

    async def update_credential(
        self, workspace_id: UUID, credential_id: UUID, **fields
    ) -> Credential | None:
        fields["last_update"] = int(time.time())
        await self.update_fields(workspace_id, credential_id, **fields)
        return await self.get_by_id(workspace_id, credential_id)
