from decimal import Decimal
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.payroll import Payroll
from app.repositories import payroll_repository
from app.schemas.payroll import PayrollCreate


async def create_payroll(
    db: AsyncSession,
    payroll_data: PayrollCreate
) -> Payroll:
    employee = await payroll_repository.get_employee_by_id(
        db, payroll_data.employee_id
    )

    if not employee:
        raise ValueError("Employee not found.")

    existing_payroll = (
        await payroll_repository.get_existing_employee_payroll(
            db,
            payroll_data.employee_id,
            payroll_data.month,
            payroll_data.year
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
        employee_id=payroll_data.employee_id,
        basic_salary=basic_salary,
        pf=pf,
        esi=esi,
        gross_salary=gross_salary,
        net_salary=net_salary,
        month=payroll_data.month,
        year=payroll_data.year
    )

    return await payroll_repository.create_payroll(
        db, payroll
    )


async def get_payroll_records(
    db: AsyncSession
) -> list[Payroll]:
    return await payroll_repository.get_all_payroll(db)


async def get_employee_payroll(
    db: AsyncSession,
    employee_id: int
) -> list[Payroll]:
    employee = await payroll_repository.get_employee_by_id(
        db, employee_id
    )

    if not employee:
        raise ValueError("Employee not found.")

    return await payroll_repository.get_employee_payroll(
        db, employee_id
    )


async def get_payroll(
    db: AsyncSession,
    payroll_id: int
) -> Payroll:
    payroll = await payroll_repository.get_payroll_by_id(
        db, payroll_id
    )

    if not payroll:
        raise ValueError("Payroll record not found.")

    return payroll
