"""Integration CRUD and execution pipeline."""
import time
from uuid import UUID, uuid4
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status
import pybreaker

from app.repositories.integration_repository import IntegrationRepository
from app.services.credential_service import CredentialService
from app.services.auth_adapter import get_auth_adapter
from app.services.transform_engine import transform
from app.services.request_executor import execute_request
from app.services.ssrf_guard import validate_url
from app.schemas.integration_schemas import (
    CreateIntegrationRequest, UpdateIntegrationRequest,
    ExecuteRequest, IntegrationResponse, ExecutionResultResponse,
)
from app.core.security import ActorContext
from app.core.constants import (
    STATUS_ACTIVE, STATUS_FAILED, STATUS_ERROR,
    STATUS_DONE, STATUS_PENDING,
)
from app.services.log_trace_service import LogTraceService

ERROR_THRESHOLD = 5


class IntegrationService:
    def __init__(self, db: AsyncSession):
        self.repo = IntegrationRepository(db)
        self.cred_service = CredentialService(db)
        self.db = db

    async def create(
        self, workspace_id: UUID, req: CreateIntegrationRequest, actor: ActorContext
    ) -> IntegrationResponse:
        # SSRF check on base_url at creation time [RT#7]
        validate_url(req.config.base_url)
        cred_export = {}
        if req.credential_id:
            cred = await self.cred_service.get_metadata(workspace_id, req.credential_id)
            cred_export = {"id": str(cred.id), "name": cred.name, "type": cred.type}
        integration = await self.repo.create(workspace_id, {
            "id": uuid4(),
            "name": req.name,
            "description": req.description,
            "type": req.type,
            "auth_method": req.auth_method,
            "config": req.config.model_dump(),
            "credential_id": req.credential_id,
            "credential_export": cred_export,
            "transform_script": req.transform_script,
            "status": STATUS_PENDING,
            "created_by": actor.id,
            "data": {"error_count": 0, "last_executed_at": None},
        })
        await self.db.commit()
        return IntegrationResponse.model_validate(integration)

    async def get(self, workspace_id: UUID, integration_id: UUID) -> IntegrationResponse:
        obj = await self.repo.get_by_id(workspace_id, integration_id)
        if not obj:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Integration not found")
        return IntegrationResponse.model_validate(obj)

    async def list_integrations(
        self, workspace_id: UUID, status_filter: int | None = None
    ) -> list[IntegrationResponse]:
        items = await self.repo.list_all(workspace_id, status_filter=status_filter)
        return [IntegrationResponse.model_validate(i) for i in items]

    async def update(
        self, workspace_id: UUID, integration_id: UUID,
        req: UpdateIntegrationRequest, actor: ActorContext,
    ) -> IntegrationResponse:
        if req.config:
            validate_url(req.config.base_url)
        updates = req.model_dump(exclude_none=True)
        if "config" in updates:
            updates["config"] = req.config.model_dump()
        updated = await self.repo.update_integration(workspace_id, integration_id, **updates)
        if not updated:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Integration not found")
        await self.db.commit()
        return IntegrationResponse.model_validate(updated)

    async def delete(self, workspace_id: UUID, integration_id: UUID) -> None:
        obj = await self.repo.get_by_id(workspace_id, integration_id)
        if not obj:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Integration not found")
        await self.repo.soft_delete(workspace_id, integration_id)
        await self.db.commit()

    async def set_status(
        self, workspace_id: UUID, integration_id: UUID, new_status: int
    ) -> IntegrationResponse:
        updated = await self.repo.update_integration(workspace_id, integration_id, status=new_status)
        if not updated:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Integration not found")
        await self.db.commit()
        return IntegrationResponse.model_validate(updated)

    async def execute(
        self, workspace_id: UUID, integration_id: UUID,
        req: ExecuteRequest, actor: ActorContext, triggered_by: str = "api",
        registration_id: UUID | None = None,
    ) -> ExecutionResultResponse:
        # Load and validate integration
        integration = await self.repo.get_by_id(workspace_id, integration_id)
        if not integration:
            raise HTTPException(status_code=404, detail="Integration not found")
        if integration.status != STATUS_ACTIVE:
            raise HTTPException(
                status_code=409,
                detail=f"Integration status is not active (status={integration.status})",
            )

        # Check credential status BEFORE decrypt [RT#15]
        cred_data = {}
        if integration.credential_id:
            cred_meta = await self.cred_service.get_metadata(workspace_id, integration.credential_id)
            if cred_meta.status != STATUS_ACTIVE:
                raise HTTPException(status_code=422, detail="Credential is revoked or expired")
            cred_data = await self.cred_service.get_for_use(workspace_id, integration.credential_id)

        # Build URL with SSRF validation [RT#7]
        cfg = integration.config
        base_url = cfg.get("base_url", "").rstrip("/")
        path = req.path.lstrip("/")
        target_url = f"{base_url}/{path}" if path else base_url
        validate_url(target_url)

        # Auth injection
        headers = dict(cfg.get("default_headers", {}))
        headers.update(req.headers)
        params: dict = {}
        adapter = get_auth_adapter(integration.auth_method, cred_data)
        headers, params = adapter.inject(headers, params)

        # Transform request (no-op v1) [RT#12]
        payload = transform(req.payload, integration.transform_script)

        # Execute HTTP call
        error_message = None
        result_status = STATUS_DONE
        response_status = None
        response_body = None
        duration_ms = 0

        try:
            response_status, _resp_headers, response_body, duration_ms = await execute_request(
                integration_id=str(integration_id),
                url=target_url,
                method=req.method,
                headers=headers,
                payload=payload,
                timeout_ms=cfg.get("timeout_ms", 10000),
                retry_count=cfg.get("retry_count", 3),
            )
            await self.repo.update_runtime_data(workspace_id, integration_id, 0, int(time.time()))
        except pybreaker.CircuitBreakerError:
            result_status = STATUS_FAILED
            error_message = "Circuit breaker is open — too many recent failures"
            await self._handle_execution_failure(workspace_id, integration_id, integration)
        except Exception as e:
            result_status = STATUS_FAILED
            error_message = str(e)
            await self._handle_execution_failure(workspace_id, integration_id, integration)

        await self.db.commit()
        await LogTraceService(self.db).log_execution(
            workspace_id=workspace_id,
            integration_id=integration_id,
            integration_export={
                "id": str(integration_id),
                "name": integration.name,
                "type": integration.type,
            },
            webhook_endpoint_id=None,
            triggered_by=triggered_by,
            actor_id=actor.id,
            method=req.method,
            url=target_url,
            request_headers=headers,
            request_body=payload,
            response_status=response_status,
            response_headers={},
            response_body=response_body,
            duration_ms=duration_ms,
            status=result_status,
            error_message=error_message,
            registration_id=registration_id,
        )
        return ExecutionResultResponse(
            status=result_status,
            response_status=response_status,
            response_body=response_body,
            duration_ms=duration_ms,
            error_message=error_message,
        )

    async def _handle_execution_failure(
        self, workspace_id: UUID, integration_id: UUID, integration
    ) -> None:
        """Increment error_count; set status=STATUS_ERROR if threshold exceeded."""
        current_data = dict(integration.data or {})
        error_count = current_data.get("error_count", 0) + 1
        await self.repo.update_runtime_data(workspace_id, integration_id, error_count, int(time.time()))
        if error_count >= ERROR_THRESHOLD:
            await self.repo.update_integration(workspace_id, integration_id, status=STATUS_ERROR)
