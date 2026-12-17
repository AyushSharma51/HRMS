from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings


# bcrypt is intentionally the only scheme: no legacy hashes to support yet.
password_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    # Turn a plain-text password into a bcrypt hash before storing it.
    return password_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    # Compare a login attempt with the stored hash.
    return password_context.verify(plain_password, hashed_password)


def create_access_token(subject: str, claims: dict | None = None) -> str:
    # subject identifies the user; extra claims (email, role, ...) are optional.
    now = datetime.now(timezone.utc)

    payload = {
        "sub": subject,
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        **(claims or {}),
    }

    return jwt.encode(
        payload,
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )


def decode_access_token(token: str) -> dict | None:
    # Returns the claims, or None when the token is invalid or expired.
    # jose also verifies the signature and the exp claim here.
    try:
        return jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )
    except JWTError:
        return None
