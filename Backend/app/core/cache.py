import json
import redis.asyncio as redis

from app.config import settings

redis_client = redis.from_url(
    settings.REDIS_URL,
    encoding="utf-8",
    decode_responses=True,
)


async def get_cache(key: str):
    data = await redis_client.get(key)

    if data is None:
        return None

    return json.loads(data)


async def set_cache(key: str, value: dict, ttl: int = 300):
    await redis_client.set(
        key,
        json.dumps(value, default=str),
        ex=ttl,
    )


async def delete_cache(key: str):
    await redis_client.delete(key)