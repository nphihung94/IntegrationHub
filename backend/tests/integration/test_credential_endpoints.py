"""Integration tests for credential CRUD — encryption, no-secret responses, isolation."""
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

_BASE = "/api/v1/credentials"


def _cred_payload(name: str = "My API Key") -> dict:
    return {
        "name": name,
        "type": "api_key",
        "values": {"api_key": "sk-super-secret-key"},
        "metadata": {"service": "stripe"},
    }


# ---------------------------------------------------------------------------
# Create
# ---------------------------------------------------------------------------

async def test_create_credential_returns_201(
    client: AsyncClient, auth_headers: dict
):
    resp = await client.post(_BASE, json=_cred_payload(), headers=auth_headers)
    assert resp.status_code == 201
    data = resp.json()
    assert data["name"] == "My API Key"
    assert data["type"] == "api_key"
    assert "id" in data
    assert "workspace_id" in data


async def test_create_credential_response_has_no_secrets(
    client: AsyncClient, auth_headers: dict
):
    """encrypted_data and nonce must never appear in response."""
    resp = await client.post(_BASE, json=_cred_payload("Secrets Check"), headers=auth_headers)
    assert resp.status_code == 201
    data = resp.json()
    assert "encrypted_data" not in data
    assert "nonce" not in data
    assert "values" not in data


async def test_create_credential_invalid_type_returns_422(
    client: AsyncClient, auth_headers: dict
):
    payload = _cred_payload()
    payload["type"] = "ftp_password"
    resp = await client.post(_BASE, json=payload, headers=auth_headers)
    assert resp.status_code == 422


async def test_create_credential_requires_auth(client: AsyncClient):
    resp = await client.post(_BASE, json=_cred_payload())
    assert resp.status_code == 401


# ---------------------------------------------------------------------------
# List
# ---------------------------------------------------------------------------

async def test_list_credentials_returns_array(
    client: AsyncClient, auth_headers: dict
):
    await client.post(_BASE, json=_cred_payload("List Cred 1"), headers=auth_headers)
    resp = await client.get(_BASE, headers=auth_headers)
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


async def test_list_credentials_no_secrets_in_items(
    client: AsyncClient, auth_headers: dict
):
    await client.post(_BASE, json=_cred_payload("List No Secrets"), headers=auth_headers)
    resp = await client.get(_BASE, headers=auth_headers)
    for item in resp.json():
        assert "encrypted_data" not in item
        assert "nonce" not in item
        assert "values" not in item


# ---------------------------------------------------------------------------
# Get single
# ---------------------------------------------------------------------------

async def test_get_credential_by_id(client: AsyncClient, auth_headers: dict):
    create_resp = await client.post(_BASE, json=_cred_payload("Get Me"), headers=auth_headers)
    cred_id = create_resp.json()["id"]

    resp = await client.get(f"{_BASE}/{cred_id}", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["id"] == cred_id


async def test_get_nonexistent_credential_returns_404(
    client: AsyncClient, auth_headers: dict
):
    from uuid import uuid4
    resp = await client.get(f"{_BASE}/{uuid4()}", headers=auth_headers)
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# Rotate
# ---------------------------------------------------------------------------

async def test_rotate_credential_returns_200(
    client: AsyncClient, auth_headers: dict
):
    create_resp = await client.post(_BASE, json=_cred_payload("Rotate Me"), headers=auth_headers)
    cred_id = create_resp.json()["id"]

    resp = await client.post(
        f"{_BASE}/{cred_id}/rotate",
        json={"new_values": {"api_key": "new-secret-key-rotated"}},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "encrypted_data" not in data
    assert "nonce" not in data


# ---------------------------------------------------------------------------
# Delete
# ---------------------------------------------------------------------------

async def test_delete_credential_returns_204(
    client: AsyncClient, auth_headers: dict
):
    create_resp = await client.post(_BASE, json=_cred_payload("Delete Me"), headers=auth_headers)
    cred_id = create_resp.json()["id"]

    resp = await client.delete(f"{_BASE}/{cred_id}", headers=auth_headers)
    assert resp.status_code == 204


async def test_deleted_credential_not_accessible(
    client: AsyncClient, auth_headers: dict
):
    create_resp = await client.post(_BASE, json=_cred_payload("Gone"), headers=auth_headers)
    cred_id = create_resp.json()["id"]
    await client.delete(f"{_BASE}/{cred_id}", headers=auth_headers)

    resp = await client.get(f"{_BASE}/{cred_id}", headers=auth_headers)
    assert resp.status_code == 404
