from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.employee import Employee
from app.models.payroll import Payroll


async def create_payroll(
    db: AsyncSession,
    payroll: Payroll
) -> Payroll:
    try:
        db.add(payroll)
        await db.commit()
        await db.refresh(payroll)
        return payroll
    except Exception:
        await db.rollback()
        raise


async def get_payroll_by_id(
    db: AsyncSession,
    payroll_id: int
) -> Payroll | None:
    return await db.get(Payroll, payroll_id)


async def get_all_payroll(
    db: AsyncSession
) -> list[Payroll]:
    statement = select(Payroll).order_by(
        Payroll.year.desc(),
        Payroll.month.desc()
    )

    result = await db.scalars(statement)
    return list(result.all())


async def get_employee_by_id(
    db: AsyncSession,
    employee_id: int
) -> Employee | None:
    return await db.get(Employee, employee_id)


async def get_employee_payroll(
    db: AsyncSession,
    employee_id: int
) -> list[Payroll]:
    statement = (
        select(Payroll)
        .where(Payroll.employee_id == employee_id)
        .order_by(Payroll.year.desc(), Payroll.month.desc())
    )

    result = await db.scalars(statement)
    return list(result.all())


async def get_existing_employee_payroll(
    db: AsyncSession,
    employee_id: int,
    month: int,
    year: int
) -> Payroll | None:
    statement = select(Payroll).where(
        Payroll.employee_id == employee_id,
        Payroll.month == month,
        Payroll.year == year
    )

    result = await db.scalar(statement)
    return result


async def get_payroll_by_company(
    db: AsyncSession,
    company_id: int,
) -> list[Payroll]:
    statement = (
        select(Payroll)
        .join(
            Employee,
            Payroll.employee_id == Employee.id,
        )
        .where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False),
        )
        .order_by(
            Payroll.year.desc(),
            Payroll.month.desc(),
        )
    )

    result = await db.scalars(statement)
    return list(result.all())
