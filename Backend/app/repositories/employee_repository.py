from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Employee


async def create_employee(
    db: AsyncSession,
    employee_data: dict,
) -> Employee:
    employee = Employee(**employee_data)

    db.add(employee)
    await db.commit()
    await db.refresh(employee)

    return employee


async def get_employee_by_id(
    db: AsyncSession,
    employee_id: int,
) -> Employee | None:
    statement = select(Employee).where(
        Employee.id == employee_id,
        Employee.is_deleted.is_(False),
    )

    result = await db.execute(statement)
    return result.scalar_one_or_none()


async def get_employee_by_code(
    db: AsyncSession,
    employee_code: str,
) -> Employee | None:
    statement = (
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(Employee.employee_code == employee_code)
    )

    result = await db.execute(statement)
    return result.scalar_one_or_none()


async def get_all_employees(
    db: AsyncSession,
) -> list[Employee]:
    statement = (
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .order_by(Employee.first_name)
    )

    result = await db.execute(statement)
    return list(result.scalars().all())


async def get_employees_by_company(
    db: AsyncSession,
    company_id: int,
) -> list[Employee]:
    statement = (
        select(Employee)
        .options(selectinload(Employee.designation))
        .where(Employee.company_id == company_id)
        .order_by(Employee.first_name)
    )

    result = await db.execute(statement)
    return list(result.scalars().all())


async def get_active_employees(
    db: AsyncSession,
) -> list[Employee]:
    statement = (
        select(Employee)
        .where(Employee.is_deleted.is_(False))
        .order_by(Employee.first_name)
    )

    result = await db.execute(statement)
    return list(result.scalars().all())


async def get_active_employees_by_company(
    db: AsyncSession,
    company_id: int,
) -> list[Employee]:
    statement = (
        select(Employee)
        .where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False),
        )
        .order_by(Employee.first_name)
    )

    result = await db.execute(statement)
    return list(result.scalars().all())


async def soft_delete_employee(
    db: AsyncSession,
    employee: Employee,
) -> Employee:
    employee.is_deleted = True
    employee.deleted_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(employee)

    return employee


async def get_deleted_employees(
    db: AsyncSession,
    company_id: int | None = None,
) -> list[Employee]:
    statement = select(Employee).where(
        Employee.is_deleted.is_(True)
    )

    if company_id is not None:
        statement = statement.where(
            Employee.company_id == company_id
        )

    statement = statement.order_by(Employee.first_name)

    result = await db.execute(statement)
    return list(result.scalars().all())


async def get_deleted_employee_by_id(
    db: AsyncSession,
    employee_id: int,
) -> Employee | None:
    statement = select(Employee).where(
        Employee.id == employee_id,
        Employee.is_deleted.is_(True),
    )

    result = await db.execute(statement)
    return result.scalar_one_or_none()


async def restore_employee(
    db: AsyncSession,
    employee: Employee,
) -> Employee:
    employee.is_deleted = False
    employee.deleted_at = None

    await db.commit()
    await db.refresh(employee)

    return employee


async def update_employee(
    db: AsyncSession,
    employee: Employee,
    update_data: dict,
) -> Employee:
    for field, value in update_data.items():
        setattr(employee, field, value)

    await db.commit()
    await db.refresh(employee)

    return employee
