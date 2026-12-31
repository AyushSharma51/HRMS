
from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.payroll import Payroll
from app.models.salary_profile import SalaryProfile

async def create_salary_profile(
    db: AsyncSession,
    profile_data: dict,
) -> SalaryProfile:
    profile = SalaryProfile(**profile_data)

    db.add(profile)
    await db.flush()
    await db.refresh(profile)

    return profile


async def get_salary_profile_by_id(
    db: AsyncSession,
    profile_id: int,
) -> SalaryProfile | None:
    result = await db.execute(
        select(SalaryProfile).where(
            SalaryProfile.id == profile_id
        )
    )

    return result.scalar_one_or_none()


async def get_active_salary_profile(
    db: AsyncSession,
    employee_id: int,
    effective_date: date | None = None,
) -> SalaryProfile | None:
    """
    Get the salary profile applicable to an employee
    on a particular date.
    """

    effective_date = effective_date or date.today()

    result = await db.execute(
        select(SalaryProfile)
        .where(
            SalaryProfile.employee_id == employee_id,
            SalaryProfile.effective_from <= effective_date,
            (
                (SalaryProfile.effective_to.is_(None))
                | (SalaryProfile.effective_to >= effective_date)
            ),
        )
        .order_by(SalaryProfile.effective_from.desc())
        .limit(1)
    )

    return result.scalar_one_or_none()


async def get_salary_profile_history(
    db: AsyncSession,
    employee_id: int,
) -> list[SalaryProfile]:
    result = await db.execute(
        select(SalaryProfile)
        .where(
            SalaryProfile.employee_id == employee_id
        )
        .order_by(SalaryProfile.effective_from.desc())
    )

    return list(result.scalars().all())


async def get_overlapping_salary_profile(
    db: AsyncSession,
    employee_id: int,
    effective_from: date,
    effective_to: date | None = None,
    exclude_profile_id: int | None = None,
) -> SalaryProfile | None:
    """
    Find an existing salary profile whose effective
    period overlaps the proposed period.
    """

    conditions = [
        SalaryProfile.employee_id == employee_id,
        (
            SalaryProfile.effective_to.is_(None)
            | (SalaryProfile.effective_to >= effective_from)
        ),
    ]

    if effective_to is not None:
        conditions.append(
            SalaryProfile.effective_from <= effective_to
        )

    if exclude_profile_id is not None:
        conditions.append(
            SalaryProfile.id != exclude_profile_id
        )

    result = await db.execute(
        select(SalaryProfile)
        .where(*conditions)
        .order_by(SalaryProfile.effective_from.desc())
        .limit(1)
    )

    return result.scalar_one_or_none()


async def update_salary_profile(
    db: AsyncSession,
    profile: SalaryProfile,
    update_data: dict,
) -> SalaryProfile:
    for field, value in update_data.items():
        setattr(profile, field, value)

    await db.flush()
    await db.refresh(profile)

    return profile


async def delete_salary_profile(
    db: AsyncSession,
    profile: SalaryProfile,
) -> None:
    await db.delete(profile)
    await db.flush()

async def has_payroll_records(
    db: AsyncSession,
    profile_id: int,
) -> bool:
    result = await db.execute(
        select(Payroll.id)
        .where(Payroll.salary_profile_id == profile_id)
        .limit(1)
    )

    return result.scalar_one_or_none() is not None
