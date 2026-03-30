"""HMAC-SHA256 webhook signature utilities (Stripe-style format)."""
import hmac
import hashlib
import secrets
import time


def generate_secret() -> str:
    """Generate a 48-byte URL-safe random signing secret."""
    return secrets.token_urlsafe(48)


def create_signature(secret: str, timestamp: int, body: bytes) -> str:
    """Create HMAC-SHA256 signature: HMAC(secret, f'{timestamp}.{body}')."""
    payload = f"{timestamp}.".encode() + body
    return hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()


def verify_signature(
    header_value: str,
    decrypted_secret: str,
    body: bytes,
    tolerance_seconds: int = 300,
) -> bool:
    """
    Verify Stripe-style signature header: t={timestamp},v1={signature}
    Returns True if valid, False otherwise.
    Never raises — invalid format = False.
    """
    try:
        parts = dict(p.split("=", 1) for p in header_value.split(","))
        timestamp = int(parts["t"])
        provided_sig = parts["v1"]
    except (KeyError, ValueError):
        return False

    # Timestamp tolerance check
    now = int(time.time())
    if abs(now - timestamp) > tolerance_seconds:
        return False

    expected = create_signature(decrypted_secret, timestamp, body)
    return hmac.compare_digest(expected, provided_sig)
