from enum import Enum

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database import get_db
from app.models.user import User
from app.repositories import user_repository


class Role(str, Enum):
    ADMIN_HR = "admin_hr"
    MANAGER = "manager"
    EMPLOYEE = "employee"


# tokenUrl lets Swagger's Authorize button call the login endpoint.
# auto_error=False so missing tokens get our own consistent 401 response.
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login",
    auto_error=False,
)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    # Resolve the user from the JWT sent in the Authorization header.
    if token is None:
        raise _unauthorized("Not authenticated.")

    payload = decode_access_token(token)

    if payload is None:
        raise _unauthorized("Invalid or expired token.")

    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise _unauthorized("Invalid token subject.")

    user = user_repository.get_user_by_id(db, user_id)

    if user is None or not user.is_active:
        raise _unauthorized("User not found or inactive.")

    return user


def require_roles(*roles: Role):
    # Route guard: JWT valid AND the user's role is one of the allowed ones.
    allowed = {role.value for role in roles}

    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return current_user

    return role_checker
