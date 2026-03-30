"""
Credential vault service. AES-256-GCM encrypt on write, decrypt in-memory only.
Raw values NEVER logged, NEVER in HTTP responses.
"""
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status

from app.repositories.credential_repository import CredentialRepository
from app.schemas.credential_schemas import (
    CreateCredentialRequest, UpdateCredentialRequest,
    RotateCredentialRequest, CredentialResponse,
)
from app.core.encryption import encrypt_dict, decrypt_dict
from app.core.security import ActorContext
from app.core.constants import STATUS_ACTIVE, STATUS_FAILED
from app.services.audit_log_service import AuditLogService


class CredentialService:
    def __init__(self, db: AsyncSession):
        self.repo = CredentialRepository(db)
        self.db = db

    async def create(
        self, workspace_id: UUID, req: CreateCredentialRequest, actor: ActorContext
    ) -> CredentialResponse:
        # Encrypt raw values — key_version 1 (current)
        key_version = 1
        ciphertext, nonce = encrypt_dict(req.values, key_version)
        cred = await self.repo.create(
            workspace_id=workspace_id,
            name=req.name,
            cred_type=req.type,
            encrypted_data=ciphertext,
            nonce=nonce,
            key_version=key_version,
            metadata=req.metadata,
            created_by=actor.id,
        )
        await self.db.commit()
        await AuditLogService(self.db).log_audit(
            workspace_id=workspace_id, actor=actor,
            action="credential.create", resource_type="credential", resource_id=cred.id,
        )
        return CredentialResponse.model_validate(cred)

    async def list_credentials(self, workspace_id: UUID) -> list[CredentialResponse]:
        creds = await self.repo.list_all(workspace_id, status=STATUS_ACTIVE)
        return [CredentialResponse.model_validate(c) for c in creds]

    async def get_metadata(self, workspace_id: UUID, credential_id: UUID) -> CredentialResponse:
        cred = await self.repo.get_by_id(workspace_id, credential_id)
        if not cred or cred.status == STATUS_FAILED:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credential not found")
        return CredentialResponse.model_validate(cred)

    async def get_for_use(self, workspace_id: UUID, credential_id: UUID) -> dict:
        """
        Decrypt credential for internal use ONLY.
        NEVER call from HTTP handler — only from integration service.
        """
        cred = await self.repo.get_with_secrets(workspace_id, credential_id)
        if not cred:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credential not found")
        if cred.status != STATUS_ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Credential is not active",
            )
        return decrypt_dict(cred.encrypted_data, cred.nonce, cred.key_version)

    async def update(
        self, workspace_id: UUID, credential_id: UUID, req: UpdateCredentialRequest, actor: ActorContext
    ) -> CredentialResponse:
        cred = await self.repo.get_by_id(workspace_id, credential_id)
        if not cred:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credential not found")
        updates: dict = {}
        if req.name:
            updates["name"] = req.name
        if req.values is not None:
            key_version = 1
            ciphertext, nonce = encrypt_dict(req.values, key_version)
            updates["encrypted_data"] = ciphertext
            updates["nonce"] = nonce
            updates["key_version"] = key_version
        if req.metadata is not None:
            updates["meta"] = req.metadata
        updated = await self.repo.update_credential(workspace_id, credential_id, **updates)
        await self.db.commit()
        await AuditLogService(self.db).log_audit(
            workspace_id=workspace_id, actor=actor,
            action="credential.update", resource_type="credential", resource_id=credential_id,
        )
        return CredentialResponse.model_validate(updated)

    async def rotate(
        self, workspace_id: UUID, credential_id: UUID, req: RotateCredentialRequest, actor: ActorContext
    ) -> CredentialResponse:
        cred = await self.repo.get_with_secrets(workspace_id, credential_id)
        if not cred:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credential not found")
        key_version = 1
        new_cipher, new_nonce = encrypt_dict(req.new_values, key_version)
        updated = await self.repo.update_credential(
            workspace_id, credential_id,
            encrypted_data=new_cipher,
            nonce=new_nonce,
            key_version=key_version,
        )
        await self.db.commit()
        await AuditLogService(self.db).log_audit(
            workspace_id=workspace_id, actor=actor,
            action="credential.rotate", resource_type="credential", resource_id=credential_id,
        )
        return CredentialResponse.model_validate(updated)

    async def delete(
        self, workspace_id: UUID, credential_id: UUID, actor: ActorContext
    ) -> None:
        cred = await self.repo.get_by_id(workspace_id, credential_id)
        if not cred:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Credential not found")
        await self.repo.soft_delete(workspace_id, credential_id)
        await self.db.commit()
        await AuditLogService(self.db).log_audit(
            workspace_id=workspace_id, actor=actor,
            action="credential.delete", resource_type="credential", resource_id=credential_id,
        )
