"""
Shared pytest fixtures for Integration Hub test suite.

Challenge: all models use PostgreSQL-specific types (JSONB, UUID as PGUUID, INET).
Solution: patch create_async_engine to strip unsupported kwargs, then replace
all PG-only column types in Base.metadata with SQLite-safe TypeDecorators.
"""
import os
import sys
import json
import time
import pytest
import pytest_asyncio
from uuid import uuid4, UUID as PyUUID
from unittest.mock import AsyncMock, patch

# --- Env MUST be set before any app import ---
os.environ["MASTER_ENCRYPTION_KEY"] = "a" * 64
os.environ["SECRET_KEY"] = "test-secret-key-for-testing-only"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["REDIS_URL"] = "redis://localhost:6379"

# ---------------------------------------------------------------------------
# Patch create_async_engine BEFORE app.core.db evaluates (strips PG-only kwargs)
# ---------------------------------------------------------------------------
import sqlalchemy.ext.asyncio as _sqla_async

_orig_create_async_engine = _sqla_async.create_async_engine


def _sqlite_safe_engine(url, **kwargs):
    kwargs.pop("pool_size", None)
    kwargs.pop("max_overflow", None)
    return _orig_create_async_engine(url, **kwargs)


_sqla_async.create_async_engine = _sqlite_safe_engine

# Now import app modules (engine is created inside app.core.db with patched fn)
from sqlalchemy import String, Text, TypeDecorator, JSON
from sqlalchemy.dialects.postgresql import JSONB, INET
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession
from httpx import AsyncClient, ASGITransport

from app.core.db import Base, engine as _app_engine
from app.core.security import create_access_token, hash_password
from app.core.constants import ROLE_OWNER, STATUS_ACTIVE
from app.models.user import User
from app.models.workspace import Workspace
from app.models.workspace_member import WorkspaceMember

# Restore original
_sqla_async.create_async_engine = _orig_create_async_engine


# ---------------------------------------------------------------------------
# SQLite-compatible TypeDecorators for PG-only types
# ---------------------------------------------------------------------------

class UUIDString(TypeDecorator):
    """Store UUID as VARCHAR(36) string in SQLite."""
    impl = String(36)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return str(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        try:
            return PyUUID(str(value))
        except (ValueError, AttributeError):
            return value


class JSONText(TypeDecorator):
    """Store JSON/JSONB as TEXT in SQLite."""
    impl = Text
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return json.dumps(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        try:
            return json.loads(value)
        except (json.JSONDecodeError, TypeError):
            return value


class InetString(TypeDecorator):
    """Store INET as VARCHAR(45) in SQLite."""
    impl = String(45)
    cache_ok = True


# ---------------------------------------------------------------------------
# Replace PG-specific column types in all ORM tables
# ---------------------------------------------------------------------------

def _patch_metadata_types(metadata):
    """Replace PGUUID, JSONB, INET with SQLite-safe equivalents on all columns."""
    for table in metadata.tables.values():
        for col in table.columns:
            if isinstance(col.type, PGUUID):
                col.type = UUIDString()
                col.type._isnull = False
            elif isinstance(col.type, JSONB):
                col.type = JSONText()
            elif isinstance(col.type, INET):
                col.type = InetString()


_patch_metadata_types(Base.metadata)


# ---------------------------------------------------------------------------
# Session-scoped table creation / teardown
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture(scope="session", autouse=True)
async def _create_tables():
    async with _app_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with _app_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


_TestSessionLocal = async_sessionmaker(_app_engine, class_=AsyncSession, expire_on_commit=False)


# ---------------------------------------------------------------------------
# Per-test DB session (rollback after each test)
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture
async def db_session() -> AsyncSession:
    async with _TestSessionLocal() as session:
        yield session
        await session.rollback()


# ---------------------------------------------------------------------------
# Domain object fixtures
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture
async def test_user(db_session: AsyncSession) -> User:
    now = int(time.time())
    user = User(
        id=uuid4(),
        email=f"testuser-{uuid4().hex[:8]}@example.com",
        password_hash=hash_password("Password123!"),
        full_name="Test User",
        is_verified=True,
        status=STATUS_ACTIVE,
        since=now,
        last_update=now,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    return user


@pytest_asyncio.fixture
async def test_workspace(db_session: AsyncSession, test_user: User) -> Workspace:
    now = int(time.time())
    ws = Workspace(
        id=uuid4(),
        name="Test Workspace",
        slug=f"test-ws-{uuid4().hex[:8]}",
        owner_id=test_user.id,
        plan="free",
        status=STATUS_ACTIVE,
        settings={},
        since=now,
        last_update=now,
    )
    db_session.add(ws)
    await db_session.flush()
    db_session.add(WorkspaceMember(
        id=uuid4(),
        workspace_id=ws.id,
        user_id=test_user.id,
        user_export={"email": test_user.email, "full_name": test_user.full_name},
        role=ROLE_OWNER,
        since=now,
    ))
    await db_session.commit()
    await db_session.refresh(ws)
    return ws


@pytest_asyncio.fixture
async def second_user(db_session: AsyncSession) -> User:
    now = int(time.time())
    user = User(
        id=uuid4(),
        email=f"user2-{uuid4().hex[:8]}@example.com",
        password_hash=hash_password("Password123!"),
        full_name="Second User",
        is_verified=True,
        status=STATUS_ACTIVE,
        since=now,
        last_update=now,
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    return user


@pytest_asyncio.fixture
async def second_workspace(db_session: AsyncSession, second_user: User) -> Workspace:
    now = int(time.time())
    ws = Workspace(
        id=uuid4(),
        name="Second Workspace",
        slug=f"second-ws-{uuid4().hex[:8]}",
        owner_id=second_user.id,
        plan="free",
        status=STATUS_ACTIVE,
        settings={},
        since=now,
        last_update=now,
    )
    db_session.add(ws)
    await db_session.flush()
    db_session.add(WorkspaceMember(
        id=uuid4(),
        workspace_id=ws.id,
        user_id=second_user.id,
        user_export={"email": second_user.email, "full_name": second_user.full_name},
        role=ROLE_OWNER,
        since=now,
    ))
    await db_session.commit()
    await db_session.refresh(ws)
    return ws


@pytest.fixture
def auth_headers(test_user: User, test_workspace: Workspace) -> dict:
    token = create_access_token(test_user.id, test_workspace.id, ROLE_OWNER)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def second_auth_headers(second_user: User, second_workspace: Workspace) -> dict:
    token = create_access_token(second_user.id, second_workspace.id, ROLE_OWNER)
    return {"Authorization": f"Bearer {token}"}


# ---------------------------------------------------------------------------
# HTTP test client
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture
async def client(db_session: AsyncSession):
    """
    httpx AsyncClient with full FastAPI app.
    - DB overridden to use the per-test SQLite session.
    - FastAPILimiter.init patched so Redis is not required.
    """
    from app.main import app
    from app.core.db import get_db

    async def _override_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_db

    with patch("fastapi_limiter.FastAPILimiter.init", new_callable=AsyncMock):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac

    app.dependency_overrides.clear()
