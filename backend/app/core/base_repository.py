"""
BaseRepository — Abstract base enforcing mandatory workspace_id isolation.
Every get/list/update/delete method MUST receive workspace_id as first argument.
This prevents cross-tenant data leaks at the repository layer.
"""
from abc import ABC
from typing import TypeVar, Generic, Type, Any
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete
from app.core.db import Base

ModelType = TypeVar("ModelType", bound=Base)


class BaseRepository(ABC, Generic[ModelType]):
    """Abstract base repository with mandatory workspace_id enforcement."""

    def __init__(self, model: Type[ModelType], db: AsyncSession):
        self.model = model
        self.db = db

    async def get_by_id(self, workspace_id: UUID, record_id: UUID) -> ModelType | None:
        """Get a single record, ALWAYS filtering by workspace_id first."""
        result = await self.db.execute(
            select(self.model).where(
                self.model.workspace_id == workspace_id,
                self.model.id == record_id,
            )
        )
        return result.scalar_one_or_none()

    async def list_all(self, workspace_id: UUID, **filters: Any) -> list[ModelType]:
        """List records, ALWAYS filtering by workspace_id first."""
        query = select(self.model).where(self.model.workspace_id == workspace_id)
        for field, value in filters.items():
            if value is not None:
                query = query.where(getattr(self.model, field) == value)
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def create(self, obj: ModelType) -> ModelType:
        """Insert a new record."""
        self.db.add(obj)
        await self.db.flush()
        await self.db.refresh(obj)
        return obj

    async def update_fields(self, workspace_id: UUID, record_id: UUID, **fields: Any) -> None:
        """Update specific fields, ALWAYS scoped to workspace_id."""
        await self.db.execute(
            update(self.model)
            .where(
                self.model.workspace_id == workspace_id,
                self.model.id == record_id,
            )
            .values(**fields)
        )

    async def delete_record(self, workspace_id: UUID, record_id: UUID) -> None:
        """Delete a record, ALWAYS scoped to workspace_id."""
        await self.db.execute(
            delete(self.model).where(
                self.model.workspace_id == workspace_id,
                self.model.id == record_id,
            )
        )
