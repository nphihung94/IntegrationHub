"""Integration tests for auth endpoints: register, login, refresh, logout, me."""
import os
import pytest
from httpx import AsyncClient

os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-testing-only")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

from app.models.user import User
from app.models.workspace import Workspace


pytestmark = pytest.mark.asyncio


async def _register(client: AsyncClient, email: str, password: str = "Password123!") -> dict:
    resp = await client.post("/api/v1/auth/register", json={
        "email": email,
        "password": password,
        "full_name": "Test User",
    })
    return resp


async def _login(client: AsyncClient, email: str, password: str = "Password123!",
                 workspace_id: str | None = None) -> dict:
    payload = {"email": email, "password": password}
    if workspace_id:
        payload["workspace_id"] = workspace_id
    return await client.post("/api/v1/auth/login", json=payload)


# ---------------------------------------------------------------------------
# Register
# ---------------------------------------------------------------------------

async def test_register_creates_user(client: AsyncClient):
    resp = await _register(client, "newuser@example.com")
    assert resp.status_code == 201
    data = resp.json()
    assert data["email"] == "newuser@example.com"
    assert "id" in data
    assert data["is_verified"] is False
    assert data["status"] == 0  # STATUS_PENDING


async def test_register_duplicate_email_returns_409(client: AsyncClient):
    email = "dup@example.com"
    await _register(client, email)
    resp = await _register(client, email)
    assert resp.status_code == 409


async def test_register_short_password_returns_422(client: AsyncClient):
    resp = await _register(client, "short@example.com", password="abc")
    assert resp.status_code == 422


async def test_register_response_has_no_password_hash(client: AsyncClient):
    resp = await _register(client, "nohash@example.com")
    data = resp.json()
    assert "password_hash" not in data
    assert "password" not in data


# ---------------------------------------------------------------------------
# Login
# ---------------------------------------------------------------------------

async def test_login_requires_active_account(client: AsyncClient):
    """Unverified (status=0) user cannot log in."""
    email = "inactive@example.com"
    await _register(client, email)
    resp = await _login(client, email)
    # Status 0 = pending/unverified → 403 from auth service
    assert resp.status_code == 403


async def test_login_wrong_password_returns_401(client: AsyncClient, test_user: User):
    resp = await _login(client, test_user.email, password="WrongPass99!")
    assert resp.status_code == 401


async def test_login_nonexistent_email_returns_404(client: AsyncClient):
    resp = await _login(client, "ghost@example.com")
    assert resp.status_code == 404


async def test_login_active_user_returns_tokens(
    client: AsyncClient, test_user: User, test_workspace: Workspace
):
    resp = await _login(client, test_user.email, workspace_id=str(test_workspace.id))
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["expires_in"] > 0


async def test_login_sets_refresh_cookie(
    client: AsyncClient, test_user: User, test_workspace: Workspace
):
    resp = await _login(client, test_user.email, workspace_id=str(test_workspace.id))
    assert resp.status_code == 200
    assert "refresh_token" in resp.cookies


# ---------------------------------------------------------------------------
# Get me
# ---------------------------------------------------------------------------

async def test_get_me_returns_user_info(
    client: AsyncClient, test_user: User, auth_headers: dict
):
    resp = await client.get("/api/v1/auth/me", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["email"] == test_user.email
    assert data["id"] == str(test_user.id)


async def test_get_me_without_token_returns_401(client: AsyncClient):
    resp = await client.get("/api/v1/auth/me")
    assert resp.status_code == 401


# ---------------------------------------------------------------------------
# Verify email
# ---------------------------------------------------------------------------

async def test_verify_email_sets_verified(
    client: AsyncClient, auth_headers: dict
):
    resp = await client.post(
        "/api/v1/auth/verify-email",
        json={"token": "stub"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["detail"] == "Email verified"


# ---------------------------------------------------------------------------
# Logout
# ---------------------------------------------------------------------------

async def test_logout_returns_204(
    client: AsyncClient, auth_headers: dict
):
    resp = await client.post("/api/v1/auth/logout", headers=auth_headers)
    assert resp.status_code == 204
