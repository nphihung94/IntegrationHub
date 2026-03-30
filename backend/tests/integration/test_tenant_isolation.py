"""
Critical tenant isolation tests.
Workspace A resources MUST NOT be accessible from workspace B context.
404 is returned (not 403) to avoid leaking resource existence.
"""
import os
import pytest
from httpx import AsyncClient

os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-testing-only")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

from app.models.workspace import Workspace

pytestmark = pytest.mark.asyncio


# ---------------------------------------------------------------------------
# Credential isolation
# ---------------------------------------------------------------------------

async def test_credential_not_visible_in_other_workspace(
    client: AsyncClient,
    auth_headers: dict,
    second_auth_headers: dict,
):
    """Credential created in workspace A must return 404 when accessed via workspace B."""
    create_resp = await client.post(
        "/api/v1/credentials",
        json={
            "name": "Workspace A Secret",
            "type": "api_key",
            "values": {"api_key": "secret-key-ws-a"},
            "metadata": {},
        },
        headers=auth_headers,
    )
    assert create_resp.status_code == 201
    cred_id = create_resp.json()["id"]

    # Workspace B tries to access workspace A's credential
    resp = await client.get(f"/api/v1/credentials/{cred_id}", headers=second_auth_headers)
    assert resp.status_code == 404


async def test_credential_list_isolated_per_workspace(
    client: AsyncClient,
    auth_headers: dict,
    second_auth_headers: dict,
):
    """Listing credentials returns only this workspace's credentials."""
    # Create in workspace A
    await client.post(
        "/api/v1/credentials",
        json={"name": "WS-A-Only", "type": "api_key", "values": {"api_key": "k"}, "metadata": {}},
        headers=auth_headers,
    )

    # Workspace B list should not contain workspace A's credential
    resp = await client.get("/api/v1/credentials", headers=second_auth_headers)
    assert resp.status_code == 200
    names = [item["name"] for item in resp.json()]
    assert "WS-A-Only" not in names


async def test_credential_delete_from_other_workspace_returns_404(
    client: AsyncClient,
    auth_headers: dict,
    second_auth_headers: dict,
):
    create_resp = await client.post(
        "/api/v1/credentials",
        json={"name": "Do Not Delete", "type": "api_key", "values": {"api_key": "k"}, "metadata": {}},
        headers=auth_headers,
    )
    cred_id = create_resp.json()["id"]

    resp = await client.delete(f"/api/v1/credentials/{cred_id}", headers=second_auth_headers)
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# Integration isolation
# ---------------------------------------------------------------------------

async def test_integration_not_visible_in_other_workspace(
    client: AsyncClient,
    auth_headers: dict,
    second_auth_headers: dict,
):
    create_resp = await client.post(
        "/api/v1/integrations",
        json={
            "name": "WS-A Integration",
            "type": "rest_api",
            "auth_method": "none",
            "config": {"base_url": "https://example.com", "timeout_ms": 5000, "retry_count": 1},
        },
        headers=auth_headers,
    )
    assert create_resp.status_code == 201
    int_id = create_resp.json()["id"]

    resp = await client.get(f"/api/v1/integrations/{int_id}", headers=second_auth_headers)
    assert resp.status_code == 404


async def test_integration_list_isolated_per_workspace(
    client: AsyncClient,
    auth_headers: dict,
    second_auth_headers: dict,
):
    await client.post(
        "/api/v1/integrations",
        json={
            "name": "WS-A-List-Only",
            "type": "rest_api",
            "auth_method": "none",
            "config": {"base_url": "https://example.com", "timeout_ms": 5000, "retry_count": 1},
        },
        headers=auth_headers,
    )

    resp = await client.get("/api/v1/integrations", headers=second_auth_headers)
    assert resp.status_code == 200
    names = [item["name"] for item in resp.json()]
    assert "WS-A-List-Only" not in names


async def test_integration_update_from_other_workspace_returns_404(
    client: AsyncClient,
    auth_headers: dict,
    second_auth_headers: dict,
):
    create_resp = await client.post(
        "/api/v1/integrations",
        json={
            "name": "Protected Integration",
            "type": "rest_api",
            "auth_method": "none",
            "config": {"base_url": "https://example.com", "timeout_ms": 5000, "retry_count": 1},
        },
        headers=auth_headers,
    )
    int_id = create_resp.json()["id"]

    resp = await client.put(
        f"/api/v1/integrations/{int_id}",
        json={"name": "Hacked Name"},
        headers=second_auth_headers,
    )
    assert resp.status_code == 404


async def test_integration_delete_from_other_workspace_returns_404(
    client: AsyncClient,
    auth_headers: dict,
    second_auth_headers: dict,
):
    create_resp = await client.post(
        "/api/v1/integrations",
        json={
            "name": "Cannot Delete From B",
            "type": "rest_api",
            "auth_method": "none",
            "config": {"base_url": "https://example.com", "timeout_ms": 5000, "retry_count": 1},
        },
        headers=auth_headers,
    )
    int_id = create_resp.json()["id"]

    resp = await client.delete(f"/api/v1/integrations/{int_id}", headers=second_auth_headers)
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# Cross-workspace invariant: workspace_id always filters first
# ---------------------------------------------------------------------------

async def test_workspace_id_always_in_response(
    client: AsyncClient,
    auth_headers: dict,
    test_workspace: Workspace,
):
    """Every credential in workspace A response has workspace_id = workspace A."""
    await client.post(
        "/api/v1/credentials",
        json={"name": "WS Check", "type": "api_key", "values": {"api_key": "k"}, "metadata": {}},
        headers=auth_headers,
    )
    resp = await client.get("/api/v1/credentials", headers=auth_headers)
    for item in resp.json():
        assert item["workspace_id"] == str(test_workspace.id)
