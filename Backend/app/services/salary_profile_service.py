
from datetime import date, timedelta

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.access_control import check_employee_access
from app.core.permissions import Role
from app.models.salary_profile import SalaryProfile
from app.models.user import User
from app.repositories import (
    employee_repository as employee_repo,
    salary_profile_repository as salary_profile_repo,
)
from app.schemas.salary_profile import (
    SalaryProfileCreate,
    SalaryProfileUpdate,
)


# --------------------------------------------------
# Helpers
# --------------------------------------------------

def check_hr_permission(current_user: User) -> None:
    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to manage salary profiles.",
        )


async def get_employee_or_404(
    db: AsyncSession,
    employee_id: int,
):
    employee = await employee_repo.get_employee_by_id(
        db,
        employee_id,
    )

    if employee is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found.",
        )

    return employee


async def get_profile_or_404(
    db: AsyncSession,
    profile_id: int,
) -> SalaryProfile:
    profile = await salary_profile_repo.get_salary_profile_by_id(
        db,
        profile_id,
    )

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Salary profile not found.",
        )

    return profile




async def validate_no_overlap(
    db: AsyncSession,
    employee_id: int,
    effective_from: date,
    effective_to: date | None,
    exclude_profile_id: int | None = None,
) -> None:
    overlapping = (
        await salary_profile_repo.get_overlapping_salary_profile(
            db,
            employee_id,
            effective_from,
            effective_to,
            exclude_profile_id,
        )
    )

    if overlapping is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "This salary profile overlaps an existing salary "
                "profile. Adjust the effective dates first."
            ),
        )


# --------------------------------------------------
# Create salary profile
# --------------------------------------------------

async def create_salary_profile(
    db: AsyncSession,
    data: SalaryProfileCreate,
    current_user: User,
) -> SalaryProfile:

    check_hr_permission(current_user)

    employee = await get_employee_or_404(
        db,
        data.employee_id,
    )

    await check_employee_access(
        db,
        current_user,
        employee.id,
    )

    await validate_no_overlap(
        db,
        employee.id,
        data.effective_from,
        data.effective_to,
    )

    profile_data = data.model_dump()

    try:
        profile = await salary_profile_repo.create_salary_profile(
            db,
            profile_data,
        )

        await db.commit()
        await db.refresh(profile)

        return profile

    except IntegrityError as error:
        await db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A salary profile already exists for this effective date.",
        ) from error

    except Exception:
        await db.rollback()
        raise


# --------------------------------------------------
# Get salary profile
# --------------------------------------------------

async def get_salary_profile(
    db: AsyncSession,
    profile_id: int,
    current_user: User,
) -> SalaryProfile:

    profile = await get_profile_or_404(
        db,
        profile_id,
    )

    await check_employee_access(
        db,
        current_user,
        profile.employee_id,
    )

    return profile


# --------------------------------------------------
# Get active salary profile
# --------------------------------------------------

async def get_active_salary_profile(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
    effective_date: date | None = None,
) -> SalaryProfile:

    employee = await get_employee_or_404(
        db,
        employee_id,
    )

    await check_employee_access(
        db,
        current_user,
        employee.id,
    )

    profile = await salary_profile_repo.get_active_salary_profile(
        db,
        employee_id,
        effective_date,
    )

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No salary profile found for the requested date.",
        )

    return profile


# --------------------------------------------------
# Get salary profile history
# --------------------------------------------------

async def get_salary_profile_history(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
) -> list[SalaryProfile]:

    employee = await get_employee_or_404(
        db,
        employee_id,
    )

    await check_employee_access(
        db,
        current_user,
        employee.id,
    )

    return await salary_profile_repo.get_salary_profile_history(
        db,
        employee_id,
    )


# --------------------------------------------------
# Update salary profile
# --------------------------------------------------

async def update_salary_profile(
    db: AsyncSession,
    profile_id: int,
    data: SalaryProfileUpdate,
    current_user: User,
) -> SalaryProfile:

    check_hr_permission(current_user)

    profile = await get_profile_or_404(
        db,
        profile_id,
    )

    await check_employee_access(
        db,
        current_user,
        profile.employee_id,
    )

    # Do not overwrite a salary profile that has already
    # become effective. Create a new revision instead.
    if profile.effective_from <= date.today():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "An effective salary profile cannot be modified. "
                "Create a new salary profile for a salary revision."
            ),
        )

    update_data = data.model_dump(
        exclude_unset=True,
    )

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No update fields were provided.",
        )

    new_effective_to = update_data.get(
        "effective_to",
        profile.effective_to,
    )

    if (
        new_effective_to is not None
        and new_effective_to < profile.effective_from
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Effective-to date cannot be before effective-from date.",
        )

    await validate_no_overlap(
        db,
        profile.employee_id,
        profile.effective_from,
        new_effective_to,
        exclude_profile_id=profile.id,
    )

    try:
        updated_profile = (
            await salary_profile_repo.update_salary_profile(
                db,
                profile,
                update_data,
            )
        )

        await db.commit()
        await db.refresh(updated_profile)

        return updated_profile

    except IntegrityError as error:
        await db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Salary profile conflicts with an existing record.",
        ) from error

    except Exception:
        await db.rollback()
        raise
# --------------------------------------------------
# Delete salary profile
# --------------------------------------------------

async def delete_salary_profile(
    db: AsyncSession,
    profile_id: int,
    current_user: User,
) -> None:

    # Only Admin and HR can delete salary profiles.
    check_hr_permission(current_user)

    profile = await get_profile_or_404(
        db,
        profile_id,
    )

    # Ensure HR can access only employees within their own company.
    await check_employee_access(
        db,
        current_user,
        profile.employee_id,
    )

    # Prevent deletion if this profile is used in payroll history.
    if await salary_profile_repo.has_payroll_records(
        db,
        profile_id,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "This salary profile is linked to payroll records "
                "and cannot be deleted."
            ),
        )

    try:
        await salary_profile_repo.delete_salary_profile(
            db,
            profile,
        )

        await db.commit()

    except IntegrityError as error:
        await db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "This salary profile cannot be deleted because "
                "it is referenced by another record."
            ),
        ) from error

    except Exception:
        await db.rollback()
        raise