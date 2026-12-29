# User routes: Admin and HR manage user accounts.

# Literal restricts a parameter to a fixed set of values.
from typing import Literal

# FastAPI tools and the async database session type.
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

# Roles and role checking.
from app.core.permissions import (
    Role,
    require_roles,
)
# Database session, User model, schemas and business logic.
from app.database import get_db
from app.models.user import User
from app.schemas.user import (
    UserCreate,
    UserListResponse,
    UserResponse,
    UserUpdate,
)
from app.services import user_service


# All routes in this file start with /users.
router = APIRouter(
    prefix="/users",
    tags=["Users"],
)


# --------------------------------------------------
# Create user account
# --------------------------------------------------

# POST /users/: create a user account.
@router.post(
    "/",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_user(
    user_data: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        return await user_service.create_user(
            db,
            user_data,
            current_user,
        )
    # Business rule failures are returned as 400 Bad Request.
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Get all user accounts
# --------------------------------------------------

# GET /users/: paginated list with search, filters and sorting.
@router.get(
    "/",
    response_model=UserListResponse,
)
async def get_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=200),
    role: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    sort_by: Literal[
        "id", "email", "role", "is_active", "created_at", "updated_at"
    ] = "id",
    sort_order: Literal["asc", "desc"] = "asc",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    return await user_service.get_users(
        db,
        current_user,
        page=page,
        page_size=page_size,
        search=search,
        role=role,
        is_active=is_active,
        sort_by=sort_by,
        sort_order=sort_order,
    )


# --------------------------------------------------
# Get individual user account
# --------------------------------------------------

# GET /users/{user_id}: view one account.
@router.get(
    "/{user_id}",
    response_model=UserResponse,
)
async def get_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        return await user_service.get_user(
            db,
            user_id,
            current_user,
        )
    # A ValueError here is returned as 404 Not Found.
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Update user account
# --------------------------------------------------

# PATCH /users/{user_id}: update an account.
@router.patch(
    "/{user_id}",
    response_model=UserResponse,
)
async def update_user(
    user_id: int,
    user_data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        return await user_service.update_user(
            db,
            user_id,
            user_data,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Deactivate user account
# --------------------------------------------------

# DELETE /users/{user_id}: deactivates the account.
@router.delete(
    "/{user_id}",
    response_model=UserResponse,
)
async def deactivate_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        return await user_service.deactivate_user(
            db,
            user_id,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error