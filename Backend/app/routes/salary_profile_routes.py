
from datetime import date

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import get_current_user
from app.database import get_db
from app.models.user import User

from app.schemas.salary_profile import (
    SalaryProfileCreate,
    SalaryProfileUpdate,
    SalaryProfileResponse,
)

from app.services import salary_profile_service


router = APIRouter(
    prefix="/salary-profiles",
    tags=["Salary Profiles"],
)


# --------------------------------------------------
# Create salary profile
# --------------------------------------------------

@router.post(
    "/",
    response_model=SalaryProfileResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create salary profile",
    description=(
        "Create a recurring salary profile for an employee. "
        "Only Admin and HR can create salary profiles."
    ),
)
async def create_salary_profile(
    profile_data: SalaryProfileCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await salary_profile_service.create_salary_profile(
        db,
        profile_data,
        current_user,
    )


# --------------------------------------------------
# Get employee salary profile history
# --------------------------------------------------

@router.get(
    "/employee/{employee_id}/history",
    response_model=list[SalaryProfileResponse],
    summary="Get salary profile history",
)
async def get_salary_profile_history(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await salary_profile_service.get_salary_profile_history(
        db,
        employee_id,
        current_user,
    )


# --------------------------------------------------
# Get active salary profile for an employee
# --------------------------------------------------

@router.get(
    "/employee/{employee_id}/active",
    response_model=SalaryProfileResponse,
    summary="Get active salary profile",
)
async def get_active_salary_profile(
    employee_id: int,
    effective_date: date | None = Query(
        default=None,
        description=(
            "Date for which the salary profile should be retrieved. "
            "Defaults to today."
        ),
    ),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await salary_profile_service.get_active_salary_profile(
        db,
        employee_id,
        current_user,
        effective_date,
    )


# --------------------------------------------------
# Get individual salary profile
# --------------------------------------------------

@router.get(
    "/{profile_id}",
    response_model=SalaryProfileResponse,
    summary="Get salary profile",
)
async def get_salary_profile(
    profile_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await salary_profile_service.get_salary_profile(
        db,
        profile_id,
        current_user,
    )


# --------------------------------------------------
# Update future salary profile
# --------------------------------------------------

@router.patch(
    "/{profile_id}",
    response_model=SalaryProfileResponse,
    summary="Update salary profile",
    description=(
        "Update a future-dated salary profile. "
        "Effective salary profiles should be revised through "
        "a new salary profile."
    ),
)
async def update_salary_profile(
    profile_id: int,
    profile_data: SalaryProfileUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await salary_profile_service.update_salary_profile(
        db,
        profile_id,
        profile_data,
        current_user,
    )
# --------------------------------------------------
# Delete salary profile
# --------------------------------------------------

@router.delete(
    "/{profile_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete salary profile",
    description=(
        "Delete a salary profile that is not linked to payroll records. "
        "Only Admin and HR can delete salary profiles."
    ),
)
async def delete_salary_profile(
    profile_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await salary_profile_service.delete_salary_profile(
        db,
        profile_id,
        current_user,
    )
