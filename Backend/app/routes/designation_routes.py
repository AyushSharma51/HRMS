# Designation routes: endpoints for creating, viewing and updating designations.

# FastAPI tools and the async database session type.
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

# Roles, current user and role checking.
from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
# Database session, User model, schemas and business logic.
from app.database import get_db
from app.models.user import User
from app.schemas.designation import (
    DesignationCreate,
    DesignationUpdate,
    DesignationResponse,
)
from app.services import designation_service


# All routes in this file start with /designations.
router = APIRouter(
    prefix="/designations",
    tags=["Designations"],
)


# POST /designations/: create a designation (Admin and HR only).
@router.post(
    "/",
    response_model=DesignationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_designation(
    designation_data: DesignationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        return await designation_service.create_designation(
            db,
            designation_data,
            current_user,
        )
    except ValueError as error:
        # Business rule failures are returned as 400 Bad Request.
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


# GET /designations/: list designations, optionally for one company.
@router.get(
    "/",
    response_model=list[DesignationResponse],
)
async def get_designations(
    company_id: int | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await designation_service.get_designations(
            db,
            company_id,
            current_user,
        )
    except PermissionError as error:
        # The user asked for data they are not allowed to see.
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(error),
        ) from error

# GET /designations/{designation_id}: view one designation.
@router.get(
    "/{designation_id}",
    response_model=DesignationResponse,
)
async def get_designation(
    designation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await designation_service.get_designation(
            db,
            designation_id,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error


# PATCH /designations/{designation_id}: update a designation (Admin and HR only).
@router.patch(
    "/{designation_id}",
    response_model=DesignationResponse,
)
async def update_designation(
    designation_id: int,
    designation_data: DesignationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        return await designation_service.update_designation(
            db,
            designation_id,
            designation_data,
            current_user,
        )
    except ValueError as error:
        # Every ValueError from the update is returned as 404.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error