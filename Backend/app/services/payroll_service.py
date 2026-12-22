from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.employee import Employee
from app.core.access_control import check_employee_access, check_payroll_access
from app.models.payroll import Payroll
from app.models.user import User
from app.repositories import payroll_repository
from app.schemas.payroll import PayrollCreate


async def create_payroll(
    db: AsyncSession,
    payroll_data: PayrollCreate,
    current_user: User,
) -> Payroll:
    employee = await check_employee_access(
        db, current_user, payroll_data.employee_id
    )

    existing_payroll = (
        await payroll_repository.get_existing_employee_payroll(
            db,
            employee.id,
            payroll_data.month,
            payroll_data.year,
        )
    )

    if existing_payroll:
        raise ValueError(
            "Payroll already exists for this employee and month."
        )

    basic_salary = Decimal(str(payroll_data.basic_salary))
    pf = Decimal(str(payroll_data.pf or 0))
    esi = Decimal(str(payroll_data.esi or 0))

    gross_salary = basic_salary
    net_salary = gross_salary - pf - esi

    if net_salary < 0:
        raise ValueError(
            "Total deductions cannot exceed gross salary."
        )

    payroll = Payroll(
        employee_id=employee.id,
        basic_salary=basic_salary,
        pf=pf,
        esi=esi,
        gross_salary=gross_salary,
        net_salary=net_salary,
        month=payroll_data.month,
        year=payroll_data.year,
    )

    return await payroll_repository.create_payroll(
        db, payroll
    )


async def get_payroll_records(
    db: AsyncSession,
    current_user: User,
) -> list[Payroll]:
    if current_user.role == "admin":
        return await payroll_repository.get_all_payroll(db)

    if current_user.role == "employee":
        return await payroll_repository.get_employee_payroll(
            db, current_user.employee_id
        )

    employee = await payroll_repository.get_employee_by_id(
        db, current_user.employee_id
    )

    if employee is None:
        raise PermissionError("Your employee record is unavailable.")

    return await payroll_repository.get_payroll_by_company(
        db, employee.company_id
    )


async def get_employee_payroll(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
) -> list[Payroll]:
    await check_employee_access(
        db, current_user, employee_id
    )

    employee = await payroll_repository.get_employee_by_id(
        db, employee_id
    )

    if employee is None:
        raise ValueError("Employee not found.")

    return await payroll_repository.get_employee_payroll(
        db, employee_id
    )


async def get_payroll(
    db: AsyncSession,
    payroll_id: int,
    current_user: User,
) -> Payroll:
    return await check_payroll_access(
        db, current_user, payroll_id
    )


async def get_payroll_by_company(
    db: AsyncSession,
    company_id: int,
) -> list[Payroll]:
    statement = (
        select(Payroll)
        .join(Employee, Payroll.employee_id == Employee.id)
        .where(Employee.company_id == company_id)
        .order_by(
            Payroll.year.desc(),
            Payroll.month.desc(),
        )
    )

    result = await db.scalars(statement)
    return list(result.all())
