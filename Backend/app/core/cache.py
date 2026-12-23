
import asyncio
import logging
import time
from typing import Any
 
logger = logging.getLogger(__name__)
 
 
class MemoryCache:
    def __init__(self):
        self._cache: dict[str, dict[str, Any]] = {}
        self._lock = asyncio.Lock()
 
    async def get(self, key: str):
        async with self._lock:
            item = self._cache.get(key)
 
            if item is None:
                return None
 
            if time.monotonic() >= item["expires_at"]:
                del self._cache[key]
                return None
 
            return item["value"]
 
    async def set(
        self,
        key: str,
        value: Any,
        ttl: int = 300,
    ):
        async with self._lock:
            self._cache[key] = {
                "value": value,
                "expires_at": time.monotonic() + ttl,
            }
 
    async def delete(self, key: str):
        async with self._lock:
            self._cache.pop(key, None)
 
    async def delete_pattern(self, pattern: str):
        async with self._lock:
            prefix = pattern.rstrip("*")
 
            keys = [
                key
                for key in self._cache
                if key.startswith(prefix)
            ]
 
            for key in keys:
                del self._cache[key]
 
    async def clear(self):
        async with self._lock:
            self._cache.clear()
 
 
memory_cache = MemoryCache()
 
 
async def get_cache(key: str):
    try:
        return await memory_cache.get(key)
    except Exception:
        logger.exception("Memory cache read failed.")
        return None
 
 
async def set_cache(
    key: str,
    value: Any,
    ttl: int = 300,
):
    try:
        await memory_cache.set(key, value, ttl)
    except Exception:
        logger.exception("Memory cache write failed.")
 
 
async def delete_cache(key: str):
    try:
        await memory_cache.delete(key)
    except Exception:
        logger.exception("Memory cache deletion failed.")
 
 
async def delete_cache_pattern(pattern: str):
    try:
        await memory_cache.delete_pattern(pattern)
    except Exception:
        logger.exception("Memory cache invalidation failed.")
 
 
