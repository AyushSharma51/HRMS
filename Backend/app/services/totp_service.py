from __future__ import annotations

import base64
import hashlib
import io
import secrets
import time
from typing import TYPE_CHECKING

import pyotp
import qrcode

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession
    from app.models.user import User

ISSUER = "Sofsure HRMS"
BACKUP_CODE_COUNT = 10


def generate_secret() -> str:
    return pyotp.random_base32()


def provisioning_uri(secret: str, email: str) -> str:
    totp = pyotp.TOTP(secret)
    return totp.provisioning_uri(name=email, issuer_name=ISSUER)


def qr_code_base64(uri: str) -> str:
    img = qrcode.make(uri)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def verify_totp(
    secret: str,
    code: str,
    last_counter: int | None,
) -> tuple[bool, int | None]:
    """
    Verify a 6-digit TOTP code against the secret.
    Returns (ok, counter) where counter is the matched time step
    (used for replay protection). ok=False on failure.
    """
    code = (code or "").strip()
    if len(code) != 6 or not code.isdigit():
        return False, None

    totp = pyotp.TOTP(secret)
    now_counter = int(time.time()) // 30

    for counter in (now_counter - 1, now_counter, now_counter + 1):
        if totp.at(counter * 30) == code:
            if last_counter is not None and counter <= last_counter:
                # Replay: code already used (or older).
                return False, None
            return True, counter

    return False, None


def generate_backup_codes(count: int = BACKUP_CODE_COUNT) -> list[str]:
    # 8 hex chars, grouped for readability: XXXX-XXXX
    codes = []
    for _ in range(count):
        raw = secrets.token_hex(4).upper()
        codes.append(f"{raw[:4]}-{raw[4:]}")
    return codes


def hash_backup_code(code: str) -> str:
    return hashlib.sha256(code.strip().upper().encode("utf-8")).hexdigest()


def verify_backup_code(code: str, stored_hashes: list[str]) -> int | None:
    """
    Returns the index of the matching (unused) hash, or None.
    Caller is responsible for marking it used (used_at = now).
    """
    h = hash_backup_code(code)
    for i, sh in enumerate(stored_hashes):
        if sh == h:
            return i
    return None

async def verify_and_consume_backup_code(
    db: AsyncSession,
    user: User,
    code: str,
) -> bool:
    from app.repositories import user_repository

    codes = await user_repository.get_backup_codes(db, user.id)
    unused = [c for c in codes if c.used_at is None]
    stored_hashes = [c.code_hash for c in unused]

    idx = verify_backup_code(code, stored_hashes)
    if idx is None:
        return False

    await user_repository.mark_backup_code_used(
        db, unused[idx].id
    )
    return True