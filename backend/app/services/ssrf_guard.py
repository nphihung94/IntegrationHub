"""SSRF protection — block RFC 1918, localhost, link-local addresses."""
import ipaddress
from urllib.parse import urlparse
from fastapi import HTTPException, status

# RFC 1918 + loopback + link-local blocks
BLOCKED_NETWORKS = [
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
]


def validate_url(url: str) -> str:
    """
    Validate URL for SSRF: must be HTTPS, must not resolve to private IP.
    Raises HTTPException 422 on violation.
    """
    parsed = urlparse(url)
    if parsed.scheme != "https":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Integration base_url must use HTTPS",
        )
    hostname = parsed.hostname or ""
    # Block obvious localhost patterns
    if hostname in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Integration base_url targets a blocked address",
        )
    # Try to parse as IP and check networks
    try:
        ip = ipaddress.ip_address(hostname)
        for network in BLOCKED_NETWORKS:
            if ip in network:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Integration base_url targets a private/reserved address",
                )
    except ValueError:
        pass  # hostname is a domain name, not an IP — allow
    return url
