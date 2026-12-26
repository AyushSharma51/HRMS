import asyncio
import time
from collections import defaultdict

from fastapi import HTTPException, Request, status

# In-memory store: key -> list of request timestamps (sliding window).
_store: dict[str, list[float]] = defaultdict(list)
_lock = asyncio.Lock()