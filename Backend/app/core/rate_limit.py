import asyncio
import time
from collections import defaultdict

from fastapi import HTTPException, Request, status

# In-memory store: key -> list of request timestamps (sliding window).
_store: dict[str, list[float]] = defaultdict(list)
_lock = asyncio.Lock()

async def check_rate_limit(
    key: str,
    limit: int,
    window_seconds: int,
) -> None:
    """
    Raise HTTP 429 if `key` has made >= `limit` requests
    in the last `window_seconds` seconds.
    """
    now = time.time()
    cutoff = now - window_seconds

    async with _lock:
        # Prune expired timestamps for this key.
        _store[key] = [t for t in _store[key] if t > cutoff]

        if len(_store[key]) >= limit:
            oldest = _store[key][0]
            retry_after = max(1, int(oldest + window_seconds - now))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
                headers={"Retry-After": str(retry_after)},
            )

        _store[key].append(now)


def client_ip(request: Request) -> str:
    """Best-effort client IP (respects X-Forwarded-For if behind a proxy)."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"