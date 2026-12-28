# Company routes: endpoints for creating, viewing and updating companies.

# FastAPI tools and the async database session type.
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

# Roles, current user and role checking.
from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
# Helpers that limit a user to their own company.
from app.core.access_control import (
    check_company_access,
    get_user_company_id,
)
# Database session, User model, schemas and business logic.
from app.database import get_db
from app.models.user import User
from app.schemas.company import (
    CompanyCreate,
    CompanyUpdate,
    CompanyResponse,
)
from app.services import company_service


# All routes in this file start with /companies.
router = APIRouter(
    prefix="/companies",
    tags=["Companies"],
)


# POST /companies/: create a company (Admin only).
@router.post(
    "/",
    response_model=CompanyResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_company(
    company_data: CompanyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN)
    ),
):
    try:
        return await company_service.create_company(
            db,
            company_data,
            current_user,
        )
    except ValueError as error:
        # Business rule failures are returned as 400 Bad Request.
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


# GET /companies/: list the companies the user is allowed to see.
@router.get("/", response_model=list[CompanyResponse])
async def get_companies(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    companies = await company_service.get_companies(db)

    # Admins see every company.
    if current_user.role == Role.ADMIN.value:
        return companies

    # Everyone else sees only their own company.
    company_id = await get_user_company_id(
        db,
        current_user,
    )

    return [
        company
        for company in companies
        if company.id == company_id
    ]


# GET /companies/{company_id}: view one company.
@router.get(
    "/{company_id}",
    response_model=CompanyResponse,
)
async def get_company(
    company_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Check that the user may access this company before loading it.
    await check_company_access(
        db,
        current_user,
        company_id,
    )

    try:
        return await company_service.get_company(
            db,
            company_id,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error


# PATCH /companies/{company_id}: update a company (Admin only).
@router.patch(
    "/{company_id}",
    response_model=CompanyResponse,
)
async def update_company(
    company_id: int,
    company_data: CompanyUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN)
    ),
):
    try:
        return await company_service.update_company(
            db,
            company_id,
            company_data,
            current_user,
        )
    except ValueError as error:
        # Every ValueError from the update is returned as 404.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error