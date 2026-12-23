
import json
import logging

import redis.asyncio as redis

from app.core.config import settings

logger = logging.getLogger(__name__)

redis_client = redis.from_url(
    settings.REDIS_URL,
    encoding="utf-8",
    decode_responses=True,
)


async def get_cache(key: str):
    try:
        data = await redis_client.get(key)

        if data is None:
            return None

        return json.loads(data)

    except Exception:
        logger.exception("Redis cache read failed.")
        return None


async def set_cache(key: str, value, ttl: int = 300):
    try:
        await redis_client.set(
            key,
            json.dumps(value, default=str),
            ex=ttl,
        )

    except Exception:
        logger.exception("Redis cache write failed.")


async def delete_cache(key: str):
    try:
        await redis_client.delete(key)

    except Exception:
        logger.exception("Redis cache deletion failed.")


async def delete_cache_pattern(pattern: str):
    """Delete all Redis keys matching a pattern."""

    try:
        async for key in redis_client.scan_iter(match=pattern):
            await redis_client.delete(key)

    except Exception:
        logger.exception("Redis pattern cache deletion failed.")
