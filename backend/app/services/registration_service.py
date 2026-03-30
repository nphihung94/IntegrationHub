"""Service for managing external app registrations on integrations."""
import time
import secrets
import hashlib
from uuid import UUID, uuid4
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from fastapi import HTTPException, status

from app.models.integration_registration import IntegrationRegistration
from app.models.integration import Integration
from app.models.execution_log import ExecutionLog
from app.schemas.registration_schemas import (
    CreateRegistrationRequest,
    RegistrationResponse,
    RegistrationCreatedResponse,
)
from app.schemas.log_schemas import ExecutionLogResponse
from app.core.constants import STATUS_ACTIVE, STATUS_FAILED


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class RegistrationService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self, workspace_id: UUID, integration_id: UUID, req: CreateRegistrationRequest
    ) -> RegistrationCreatedResponse:
        token = secrets.token_urlsafe(32)
        record = IntegrationRegistration(
            id=uuid4(),
            integration_id=integration_id,
            workspace_id=workspace_id,
            app_name=req.app_name,
            app_url=req.app_url,
            description=req.description,
            token_prefix=token[:8],
            token_hash=_hash_token(token),
            status=STATUS_ACTIVE,
            since=int(time.time()),
        )
        self.db.add(record)
        await self.db.commit()
        await self.db.refresh(record)
        resp = RegistrationCreatedResponse.model_validate(record)
        resp.token = token  # type: ignore[attr-defined]
        return resp

    async def list_registrations(
        self, workspace_id: UUID, integration_id: UUID
    ) -> list[RegistrationResponse]:
        result = await self.db.execute(
            select(IntegrationRegistration).where(
                IntegrationRegistration.workspace_id == workspace_id,
                IntegrationRegistration.integration_id == integration_id,
            ).order_by(IntegrationRegistration.since.desc())
        )
        return [RegistrationResponse.model_validate(r) for r in result.scalars().all()]

    async def revoke(
        self, workspace_id: UUID, integration_id: UUID, registration_id: UUID
    ) -> None:
        result = await self.db.execute(
            select(IntegrationRegistration).where(
                IntegrationRegistration.workspace_id == workspace_id,
                IntegrationRegistration.integration_id == integration_id,
                IntegrationRegistration.id == registration_id,
            )
        )
        record = result.scalar_one_or_none()
        if not record:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found")
        await self.db.execute(
            update(IntegrationRegistration)
            .where(IntegrationRegistration.id == registration_id)
            .values(status=STATUS_FAILED)
        )
        await self.db.commit()

    async def list_all_for_workspace(self, workspace_id: UUID) -> list[RegistrationResponse]:
        """List all registrations across workspace, joined with integration name."""
        result = await self.db.execute(
            select(IntegrationRegistration, Integration.name)
            .join(Integration, Integration.id == IntegrationRegistration.integration_id)
            .where(IntegrationRegistration.workspace_id == workspace_id)
            .order_by(IntegrationRegistration.since.desc())
        )
        rows = result.all()
        responses = []
        for reg, int_name in rows:
            resp = RegistrationResponse.model_validate(reg)
            resp.integration_name = int_name
            responses.append(resp)
        return responses

    async def get_logs(
        self, workspace_id: UUID, registration_id: UUID, limit: int = 50
    ) -> list[ExecutionLogResponse]:
        """Get execution logs triggered by this registration."""
        result = await self.db.execute(
            select(ExecutionLog)
            .where(
                ExecutionLog.workspace_id == workspace_id,
                ExecutionLog.registration_id == registration_id,
            )
            .order_by(ExecutionLog.since.desc())
            .limit(limit)
        )
        return [ExecutionLogResponse.model_validate(r) for r in result.scalars().all()]

    async def verify_token(self, integration_id: UUID, token: str) -> IntegrationRegistration | None:
        """Verify a registration token — used by execute endpoint for external callers."""
        token_hash = _hash_token(token)
        result = await self.db.execute(
            select(IntegrationRegistration).where(
                IntegrationRegistration.integration_id == integration_id,
                IntegrationRegistration.token_hash == token_hash,
                IntegrationRegistration.status == STATUS_ACTIVE,
            )
        )
        record = result.scalar_one_or_none()
        if record:
            # Update last_used timestamp
            await self.db.execute(
                update(IntegrationRegistration)
                .where(IntegrationRegistration.id == record.id)
                .values(last_used=int(time.time()))
            )
            await self.db.commit()
        return record
