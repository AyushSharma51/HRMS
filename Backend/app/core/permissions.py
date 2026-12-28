from enum import Enum

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.cache import get_cache, set_cache
from app.core.security import decode_access_token
from app.database import get_db
from app.models.user import User
from app.repositories import user_repository


class Role(str, Enum):
    ADMIN = "admin"
    HR = "hr"
    EMPLOYEE = "employee"


oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login",
    auto_error=False,
)


def unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def forbidden(detail: str = "You do not have permission to perform this action.") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=detail,
    )


async def get_current_user(
    request: Request,
    token: str | None = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:

    if token is None:
        raise unauthorized("Not authenticated.")

    payload = decode_access_token(token)

    if payload is None:
        raise unauthorized("Invalid or expired token.")

    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise unauthorized("Invalid token subject.")

    # Check local cache first
    cache_key = f"auth:user:{user_id}"

    cached_user = await get_cache(cache_key)

    if cached_user is not None:
        user = User(**cached_user)

    else:
        # Cache miss: fetch from PostgreSQL
        user = await user_repository.get_user_by_id(
            db, user_id
        )

        if user is None:
            raise unauthorized("User not found or inactive.")

        # Store only the fields needed for authentication
        user_data = {
            "id": user.id,
            "email": user.email,
            "role": user.role,
            "employee_id": user.employee_id,
            "is_active": user.is_active,
        }

        await set_cache(
            cache_key,
            user_data,
            ttl=30,
        )

    # Existing security checks
    if not user.is_active:
        raise unauthorized("User not found or inactive.")

    if user.role not in {role.value for role in Role}:
        raise forbidden(
            "Your account is not authorized to access this application."
        )

    # Force TOTP enrollment for privileged roles.
    # Exempt the enrollment endpoints themselves.
    enrollment_paths = {"/api/auth/totp/setup", "/api/auth/totp/verify-setup"}
    if user.role in {Role.ADMIN.value, Role.HR.value}:
        if not user.totp_enabled and request.url.path not in enrollment_paths:
            raise forbidden(
                "You must enable an authenticator app before accessing this "
                "application. Call POST /api/auth/totp/setup to begin enrollment."
            )

    # Invalidate tokens issued before the last password change.
    if user.password_changed_at is not None:
        token_issued_at = payload.get("iat")
        if token_issued_at is not None:
            changed_ts = user.password_changed_at.timestamp()
            if float(token_issued_at) < changed_ts:
                raise unauthorized("Session expired. Please log in again.")

    return user

def require_roles(*roles: Role):
    allowed_roles = {role.value for role in roles}

    async def role_checker(
        current_user: User = Depends(get_current_user),
    ) -> User:

        if current_user.role not in allowed_roles:
            raise forbidden()

        return current_user

    return role_checker


# Individual role dependencies

get_admin = require_roles(Role.ADMIN)

get_hr = require_roles(Role.HR)

get_employee = require_roles(Role.EMPLOYEE)


# Combined role dependencies

get_admin_or_hr = require_roles(
    Role.ADMIN,
    Role.HR,
)

get_admin_or_employee = require_roles(
    Role.ADMIN,
    Role.EMPLOYEE,
)

get_any_authenticated_user = get_current_user


async def get_current_user_optional(
    request: Request,
    token: str | None = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """
    Return the authenticated user if a valid bearer token is provided.
    Return None if no token is provided.
    Invalid or expired tokens still raise 401.
    """

    if token is None:
        return None

    return await get_current_user(
        request=request,
        token=token,
        db=db,
    )