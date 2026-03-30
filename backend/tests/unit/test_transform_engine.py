"""Unit tests for TransformEngine (v1 no-op stub)."""
import os

os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

from app.services.transform_engine import transform


def test_no_expression_returns_input_unchanged():
    data = {"name": "Alice", "age": 30}
    result = transform(data, None)
    assert result == data


def test_empty_expression_returns_input_unchanged():
    data = {"key": "value"}
    result = transform(data, "")
    assert result == data


def test_expression_with_simple_data_returns_unchanged():
    """v1 stub: any expression is a no-op and returns input unchanged."""
    data = {"items": [1, 2, 3]}
    result = transform(data, ".items[]")
    assert result == data


def test_expression_with_nested_data_returns_unchanged():
    data = {"user": {"name": "Bob", "roles": ["admin", "viewer"]}}
    result = transform(data, ".user.name")
    assert result == data


def test_transform_returns_same_object_reference_for_none():
    """None expression: returned dict is the same reference (no copy overhead)."""
    data = {"x": 1}
    result = transform(data, None)
    assert result is data


def test_transform_with_expression_returns_dict():
    """Even with an expression, result is always a dict in v1."""
    data = {"a": 1}
    result = transform(data, ".a")
    assert isinstance(result, dict)


def test_empty_dict_unchanged():
    result = transform({}, None)
    assert result == {}


def test_complex_payload_unchanged():
    data = {
        "event": "order.completed",
        "data": {
            "order_id": "ord-123",
            "total": 99.99,
            "items": [{"sku": "A1", "qty": 2}],
        },
        "metadata": {"source": "api", "version": 2},
    }
    result = transform(data, ".data.order_id")
    assert result == data
