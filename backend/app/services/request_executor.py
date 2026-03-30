"""Outbound HTTP request executor with retry and circuit breaker."""
import time
import httpx
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
import pybreaker

# Module-level circuit breaker registry — per-integration
_circuit_breakers: dict[str, pybreaker.CircuitBreaker] = {}

# Shared async client with connection pooling
_http_client: httpx.AsyncClient | None = None


def _get_circuit_breaker(integration_id: str) -> pybreaker.CircuitBreaker:
    if integration_id not in _circuit_breakers:
        _circuit_breakers[integration_id] = pybreaker.CircuitBreaker(
            fail_max=5,
            reset_timeout=60,
            name=f"integration-{integration_id}",
        )
    return _circuit_breakers[integration_id]


def get_http_client() -> httpx.AsyncClient:
    global _http_client
    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.AsyncClient(
            limits=httpx.Limits(max_connections=100, max_keepalive_connections=20),
            follow_redirects=True,
        )
    return _http_client


async def execute_request(
    integration_id: str,
    url: str,
    method: str,
    headers: dict,
    payload: dict | None,
    timeout_ms: int = 10000,
    retry_count: int = 3,
) -> tuple[int, dict, str, int]:
    """
    Execute HTTP request with tenacity retry and pybreaker circuit breaker.
    Returns (status_code, response_headers, response_body_str, duration_ms).
    Raises httpx.HTTPError or pybreaker.CircuitBreakerError on failure.
    """
    cb = _get_circuit_breaker(integration_id)
    client = get_http_client()
    timeout = httpx.Timeout(timeout=timeout_ms / 1000, connect=5.0)

    async def _do_request():
        start = time.monotonic()
        response = await client.request(
            method=method,
            url=url,
            headers=headers,
            json=payload if payload else None,
            timeout=timeout,
        )
        duration = int((time.monotonic() - start) * 1000)
        # Raise on 5xx for retry logic (not 4xx)
        if response.status_code >= 500:
            response.raise_for_status()
        return response.status_code, dict(response.headers), response.text, duration

    @retry(
        stop=stop_after_attempt(retry_count),
        wait=wait_exponential(multiplier=1, min=2, max=10),
        retry=retry_if_exception_type(
            (httpx.NetworkError, httpx.TimeoutException, httpx.HTTPStatusError)
        ),
        reraise=True,
    )
    async def _with_retry():
        return await cb.call_async(_do_request)

    return await _with_retry()


async def close_http_client():
    global _http_client
    if _http_client and not _http_client.is_closed:
        await _http_client.aclose()
