from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role
from app.models.employee import Employee
from app.models.payroll import Payroll
from app.models.designation import Designation
from app.models.notice import Notice
from app.models.user import User


VALID_ROLES = {role.value for role in Role}


def access_denied(
    detail: str = "You are not authorized to access this resource.",
) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=detail,
    )


def ensure_valid_role(current_user: User) -> None:
    if current_user.role not in VALID_ROLES:
        raise access_denied("Your account has an invalid role.")


async def get_user_employee(
    db: AsyncSession,
    current_user: User,
) -> Employee:
    ensure_valid_role(current_user)

    result = await db.execute(
        select(Employee).where(
            Employee.id == current_user.employee_id,
            Employee.is_deleted.is_(False),
        )
    )

    employee = result.scalar_one_or_none()

    if employee is None:
        raise access_denied(
            "Your employee record is unavailable."
        )

    return employee


async def get_user_company_id(
    db: AsyncSession,
    current_user: User,
) -> int | None:
    ensure_valid_role(current_user)

    if current_user.role == Role.ADMIN.value:
        return None

    employee = await get_user_employee(db, current_user)
    return employee.company_id


async def check_company_access(
    db: AsyncSession,
    current_user: User,
    company_id: int,
) -> None:
    ensure_valid_role(current_user)

    if current_user.role == Role.ADMIN.value:
        return

    employee = await get_user_employee(db, current_user)

    if employee.company_id != company_id:
        raise access_denied(
            "You cannot access records belonging to another company."
        )


async def check_employee_access(
    db: AsyncSession,
    current_user: User,
    employee_id: int,
) -> Employee:
    ensure_valid_role(current_user)

    result = await db.execute(
        select(Employee).where(
            Employee.id == employee_id,
            Employee.is_deleted.is_(False),
        )
    )

    target_employee = result.scalar_one_or_none()

    if target_employee is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found.",
        )

    if current_user.role == Role.ADMIN.value:
        return target_employee

    current_employee = await get_user_employee(
        db,
        current_user,
    )

    if current_user.role == Role.HR.value:
        if current_employee.company_id != target_employee.company_id:
            raise access_denied(
                "You cannot access employees from another company."
            )

    elif current_user.role == Role.EMPLOYEE.value:
        if current_employee.id != target_employee.id:
            raise access_denied(
                "You can only access your own employee record."
            )

    return target_employee


async def check_payroll_access(
    db: AsyncSession,
    current_user: User,
    payroll_id: int,
) -> Payroll:
    result = await db.execute(
        select(Payroll).where(
            Payroll.id == payroll_id,
        )
    )

    payroll = result.scalar_one_or_none()

    if payroll is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll record not found.",
        )

    await check_employee_access(
        db,
        current_user,
        payroll.employee_id,
    )

    return payroll


async def check_designation_access(
    db: AsyncSession,
    current_user: User,
    designation_id: int,
) -> Designation:
    result = await db.execute(
        select(Designation).where(
            Designation.id == designation_id,
        )
    )

    designation = result.scalar_one_or_none()

    if designation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Designation not found.",
        )

    await check_company_access(
        db,
        current_user,
        designation.company_id,
    )

    return designation


async def check_notice_access(
    db: AsyncSession,
    current_user: User,
    notice_id: int,
) -> Notice:
    ensure_valid_role(current_user)

    result = await db.execute(
        select(Notice).where(
            Notice.id == notice_id,
            Notice.is_deleted.is_(False),
        )
    )

    notice = result.scalar_one_or_none()

    if notice is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notice not found.",
        )

    await check_company_access(
        db,
        current_user,
        notice.company_id,
    )

    if current_user.role == Role.EMPLOYEE.value:
        if (
            notice.audience_type != "all"
            and notice.employee_id != current_user.employee_id
        ):
            raise access_denied(
                "This notice is not intended for your account."
            )

        if (
            notice.scheduled_at is not None
            and notice.scheduled_at > datetime.now(timezone.utc)
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Notice not found.",
            )

    return notice
