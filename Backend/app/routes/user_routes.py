from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
from app.database import get_db
from app.models.user import User
from app.schemas.user import (
    UserCreate,
    UserUpdate,
    UserResponse,
)
from app.services import user_service


router = APIRouter(
    prefix="/users",
    tags=["Users"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "/",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def create_user(
    user_data: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        return await user_service.create_user(
            db, user_data, current_user
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )


@router.get(
    "/",
    response_model=list[UserResponse],
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def get_users(
    db: AsyncSession = Depends(get_db)
):
    return await user_service.get_users(db)


@router.get(
    "/{user_id}",
    response_model=UserResponse,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def get_user(
    user_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await user_service.get_user(db, user_id)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        )


@router.patch(
    "/{user_id}",
    response_model=UserResponse,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def update_user(
    user_id: int,
    user_data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        return await user_service.update_user(
            db, user_id, user_data, current_user
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )


@router.delete(
    "/{user_id}",
    response_model=UserResponse,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def deactivate_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        return await user_service.deactivate_user(
            db, user_id, current_user
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        )
