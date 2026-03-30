"""Integration tests for integration CRUD, pause/resume endpoints."""
import os
import pytest
from httpx import AsyncClient

os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-testing-only")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

pytestmark = pytest.mark.asyncio

_BASE = "/api/v1/integrations"


def _integration_payload(name: str = "Test Integration") -> dict:
    return {
        "name": name,
        "description": "A test integration",
        "type": "rest_api",
        "auth_method": "none",
        "config": {
            "base_url": "https://httpbin.org",
            "default_headers": {},
            "timeout_ms": 5000,
            "retry_count": 1,
        },
    }


# ---------------------------------------------------------------------------
# Create
# ---------------------------------------------------------------------------

async def test_create_integration_returns_201(
    client: AsyncClient, auth_headers: dict
):
    resp = await client.post(_BASE, json=_integration_payload(), headers=auth_headers)
    assert resp.status_code == 201
    data = resp.json()
    assert data["name"] == "Test Integration"
    assert data["status"] == 0  # STATUS_PENDING / draft
    assert "id" in data
    assert "workspace_id" in data


async def test_create_integration_invalid_type_returns_422(
    client: AsyncClient, auth_headers: dict
):
    payload = _integration_payload()
    payload["type"] = "invalid_type"
    resp = await client.post(_BASE, json=payload, headers=auth_headers)
    assert resp.status_code == 422


async def test_create_integration_invalid_auth_method_returns_422(
    client: AsyncClient, auth_headers: dict
):
    payload = _integration_payload()
    payload["auth_method"] = "ftp"
    resp = await client.post(_BASE, json=payload, headers=auth_headers)
    assert resp.status_code == 422


async def test_create_integration_requires_auth(client: AsyncClient):
    resp = await client.post(_BASE, json=_integration_payload())
    assert resp.status_code == 401


# ---------------------------------------------------------------------------
# List
# ---------------------------------------------------------------------------

async def test_list_integrations_returns_array(
    client: AsyncClient, auth_headers: dict
):
    await client.post(_BASE, json=_integration_payload("List Int 1"), headers=auth_headers)
    resp = await client.get(_BASE, headers=auth_headers)
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


async def test_list_integrations_filter_by_status(
    client: AsyncClient, auth_headers: dict
):
    await client.post(_BASE, json=_integration_payload("Filter Test"), headers=auth_headers)
    resp = await client.get(f"{_BASE}?status_filter=0", headers=auth_headers)
    assert resp.status_code == 200
    for item in resp.json():
        assert item["status"] == 0


# ---------------------------------------------------------------------------
# Get single
# ---------------------------------------------------------------------------

async def test_get_integration_by_id(client: AsyncClient, auth_headers: dict):
    create_resp = await client.post(_BASE, json=_integration_payload("Get Me"), headers=auth_headers)
    int_id = create_resp.json()["id"]
    resp = await client.get(f"{_BASE}/{int_id}", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["id"] == int_id


async def test_get_nonexistent_integration_returns_404(
    client: AsyncClient, auth_headers: dict
):
    from uuid import uuid4
    resp = await client.get(f"{_BASE}/{uuid4()}", headers=auth_headers)
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# Update
# ---------------------------------------------------------------------------

async def test_update_integration_name(client: AsyncClient, auth_headers: dict):
    create_resp = await client.post(_BASE, json=_integration_payload("Old Name"), headers=auth_headers)
    int_id = create_resp.json()["id"]

    resp = await client.put(
        f"{_BASE}/{int_id}",
        json={"name": "New Name"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["name"] == "New Name"


# ---------------------------------------------------------------------------
# Pause / Resume
# ---------------------------------------------------------------------------

async def test_pause_integration(client: AsyncClient, auth_headers: dict):
    create_resp = await client.post(_BASE, json=_integration_payload("Pause Me"), headers=auth_headers)
    int_id = create_resp.json()["id"]

    resp = await client.post(f"{_BASE}/{int_id}/pause", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == -1  # STATUS_PAUSED


async def test_resume_integration(client: AsyncClient, auth_headers: dict):
    create_resp = await client.post(_BASE, json=_integration_payload("Resume Me"), headers=auth_headers)
    int_id = create_resp.json()["id"]

    await client.post(f"{_BASE}/{int_id}/pause", headers=auth_headers)
    resp = await client.post(f"{_BASE}/{int_id}/resume", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["status"] == 1  # STATUS_ACTIVE


# ---------------------------------------------------------------------------
# Delete
# ---------------------------------------------------------------------------

async def test_delete_integration_returns_204(
    client: AsyncClient, auth_headers: dict
):
    create_resp = await client.post(_BASE, json=_integration_payload("Delete Me"), headers=auth_headers)
    int_id = create_resp.json()["id"]
    resp = await client.delete(f"{_BASE}/{int_id}", headers=auth_headers)
    assert resp.status_code == 204
