"""Unit tests for AES-256-GCM encryption utility."""
import os
import base64
import pytest
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag

# Env must be set before app imports
os.environ.setdefault("MASTER_ENCRYPTION_KEY", "a" * 64)
os.environ.setdefault("SECRET_KEY", "test-secret-key")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379")

from app.core.encryption import encrypt, decrypt, encrypt_dict, decrypt_dict


def test_encrypt_decrypt_roundtrip():
    plaintext = "super-secret-api-key-12345"
    ciphertext, nonce = encrypt(plaintext)
    result = decrypt(ciphertext, nonce)
    assert result == plaintext


def test_unique_nonce_per_encrypt():
    """Each encrypt call produces a different nonce."""
    plaintext = "same-value"
    _, nonce1 = encrypt(plaintext)
    _, nonce2 = encrypt(plaintext)
    assert nonce1 != nonce2


def test_different_ciphertext_per_encrypt():
    """Same plaintext produces different ciphertext due to random nonce."""
    plaintext = "same-value"
    ct1, _ = encrypt(plaintext)
    ct2, _ = encrypt(plaintext)
    assert ct1 != ct2


def test_wrong_key_fails():
    """Decrypting with a different key raises an error."""
    plaintext = "my-secret"
    ciphertext, nonce = encrypt(plaintext)

    # Patch settings to use a different key inline
    wrong_key = bytes.fromhex("b" * 64)
    nonce_bytes = base64.b64decode(nonce)
    ct_bytes = base64.b64decode(ciphertext)
    aesgcm = AESGCM(wrong_key)
    with pytest.raises(InvalidTag):
        aesgcm.decrypt(nonce_bytes, ct_bytes, None)


def test_tampered_ciphertext_fails():
    """Modifying ciphertext bytes breaks GCM authentication tag."""
    plaintext = "tamper-test"
    ciphertext_b64, nonce_b64 = encrypt(plaintext)

    ct_bytes = bytearray(base64.b64decode(ciphertext_b64))
    ct_bytes[0] ^= 0xFF  # flip bits in first byte
    tampered = base64.b64encode(bytes(ct_bytes)).decode()

    with pytest.raises(Exception):  # InvalidTag or similar
        decrypt(tampered, nonce_b64)


def test_empty_string_encryption():
    """Empty string can be encrypted and decrypted."""
    ciphertext, nonce = encrypt("")
    result = decrypt(ciphertext, nonce)
    assert result == ""


def test_encrypt_dict_roundtrip():
    """encrypt_dict serialises dict to JSON then encrypts; decrypt_dict reverses."""
    data = {"api_key": "sk-abc123", "region": "us-east-1", "nested": {"level": 2}}
    ciphertext, nonce = encrypt_dict(data)
    result = decrypt_dict(ciphertext, nonce)
    assert result == data


def test_encrypt_dict_no_plaintext_in_ciphertext():
    """Ciphertext must not contain recognisable key names."""
    data = {"password": "hunter2"}
    ciphertext, _ = encrypt_dict(data)
    assert "hunter2" not in ciphertext
    assert "password" not in ciphertext


def test_nonce_is_base64():
    """Returned nonce is valid base64."""
    _, nonce = encrypt("hello")
    decoded = base64.b64decode(nonce)
    assert len(decoded) == 12  # GCM nonce is 12 bytes
