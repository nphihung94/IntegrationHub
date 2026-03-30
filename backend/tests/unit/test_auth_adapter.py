"""Unit tests for auth adapters — JWT, OAuth2, APIKey, Basic, NoAuth."""
import os
import base64

os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

from app.services.auth_adapter import (
    JWTAdapter,
    OAuth2Adapter,
    APIKeyAdapter,
    BasicAdapter,
    NoAuthAdapter,
    get_auth_adapter,
)


def _call(adapter, headers=None, params=None):
    return adapter.inject(headers or {}, params or {})


# ---------------------------------------------------------------------------
# JWTAdapter
# ---------------------------------------------------------------------------

def test_jwt_adapter_sets_bearer_header():
    adapter = JWTAdapter({"token": "my-jwt-token"})
    headers, params = _call(adapter)
    assert headers["Authorization"] == "Bearer my-jwt-token"
    assert params == {}


def test_jwt_adapter_empty_token():
    adapter = JWTAdapter({})
    headers, _ = _call(adapter)
    assert headers["Authorization"] == "Bearer "


# ---------------------------------------------------------------------------
# OAuth2Adapter
# ---------------------------------------------------------------------------

def test_oauth2_adapter_sets_bearer_header():
    adapter = OAuth2Adapter({"access_token": "oauth-access-token"})
    headers, params = _call(adapter)
    assert headers["Authorization"] == "Bearer oauth-access-token"
    assert params == {}


# ---------------------------------------------------------------------------
# APIKeyAdapter
# ---------------------------------------------------------------------------

def test_api_key_adapter_default_header():
    adapter = APIKeyAdapter({"api_key": "sk-test-key"})
    headers, params = _call(adapter)
    assert headers["X-Api-Key"] == "sk-test-key"
    assert params == {}


def test_api_key_adapter_custom_header_name():
    adapter = APIKeyAdapter({"api_key": "key123", "header_name": "X-Custom-Auth"})
    headers, params = _call(adapter)
    assert headers["X-Custom-Auth"] == "key123"


def test_api_key_adapter_in_query_param():
    adapter = APIKeyAdapter({"api_key": "qp-key", "in_query": True, "query_param": "token"})
    headers, params = _call(adapter)
    assert params["token"] == "qp-key"
    assert "X-Api-Key" not in headers


def test_api_key_adapter_default_query_param_name():
    adapter = APIKeyAdapter({"api_key": "qp-key", "in_query": True})
    _, params = _call(adapter)
    assert params["api_key"] == "qp-key"


# ---------------------------------------------------------------------------
# BasicAdapter
# ---------------------------------------------------------------------------

def test_basic_adapter_sets_authorization():
    adapter = BasicAdapter({"username": "alice", "password": "secret"})
    headers, params = _call(adapter)
    assert headers["Authorization"].startswith("Basic ")
    decoded = base64.b64decode(headers["Authorization"][6:]).decode()
    assert decoded == "alice:secret"
    assert params == {}


def test_basic_adapter_empty_credentials():
    adapter = BasicAdapter({})
    headers, _ = _call(adapter)
    decoded = base64.b64decode(headers["Authorization"][6:]).decode()
    assert decoded == ":"


# ---------------------------------------------------------------------------
# NoAuthAdapter
# ---------------------------------------------------------------------------

def test_no_auth_adapter_does_not_modify():
    adapter = NoAuthAdapter()
    headers = {"Content-Type": "application/json"}
    params = {"q": "search"}
    out_headers, out_params = adapter.inject(headers, params)
    assert out_headers == headers
    assert out_params == params


# ---------------------------------------------------------------------------
# get_auth_adapter factory
# ---------------------------------------------------------------------------

def test_factory_jwt():
    adapter = get_auth_adapter("jwt", {"token": "t"})
    assert isinstance(adapter, JWTAdapter)


def test_factory_oauth2():
    adapter = get_auth_adapter("oauth2", {"access_token": "tok"})
    assert isinstance(adapter, OAuth2Adapter)


def test_factory_api_key():
    adapter = get_auth_adapter("api_key", {"api_key": "k"})
    assert isinstance(adapter, APIKeyAdapter)


def test_factory_basic():
    adapter = get_auth_adapter("basic", {"username": "u", "password": "p"})
    assert isinstance(adapter, BasicAdapter)


def test_factory_none_string():
    adapter = get_auth_adapter("none", {})
    assert isinstance(adapter, NoAuthAdapter)


def test_factory_unknown_method_returns_no_auth():
    adapter = get_auth_adapter("ftp_auth", {})
    assert isinstance(adapter, NoAuthAdapter)
