"""AES-256-GCM encryption utility. Nonce MUST be unique per operation."""
import os
import base64
import json
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from app.core.config import settings


def _get_key(key_version: int) -> bytes:
    """Load encryption key for given version from ENV config."""
    versions = settings.get_encryption_key_versions()
    if key_version in versions:
        return versions[key_version]
    # Fallback to master key for version 1
    if key_version == 1:
        return settings.get_master_key_bytes()
    raise ValueError(f"Unknown key version: {key_version}")


def encrypt(plaintext: str, key_version: int = 1) -> tuple[str, str]:
    """
    Encrypt plaintext string with AES-256-GCM.
    Returns (ciphertext_b64, nonce_b64).
    Nonce is os.urandom(12) — NEVER reuse.
    """
    key = _get_key(key_version)
    nonce = os.urandom(12)
    aesgcm = AESGCM(key)
    ciphertext = aesgcm.encrypt(nonce, plaintext.encode(), None)
    return (
        base64.b64encode(ciphertext).decode(),
        base64.b64encode(nonce).decode(),
    )


def decrypt(ciphertext_b64: str, nonce_b64: str, key_version: int = 1) -> str:
    """Decrypt AES-256-GCM ciphertext. Returns plaintext string."""
    key = _get_key(key_version)
    nonce = base64.b64decode(nonce_b64)
    ciphertext = base64.b64decode(ciphertext_b64)
    aesgcm = AESGCM(key)
    return aesgcm.decrypt(nonce, ciphertext, None).decode()


def encrypt_dict(data: dict, key_version: int = 1) -> tuple[str, str]:
    """Serialize dict to JSON then encrypt."""
    return encrypt(json.dumps(data), key_version)


def decrypt_dict(ciphertext_b64: str, nonce_b64: str, key_version: int = 1) -> dict:
    """Decrypt and deserialize JSON dict."""
    return json.loads(decrypt(ciphertext_b64, nonce_b64, key_version))
