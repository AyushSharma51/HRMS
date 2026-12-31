
# Payroll repository: database queries for payroll records.

from decimal import Decimal

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.employee import Employee
from app.models.payroll import Payroll


async def create_payroll(
    db: AsyncSession,
    payroll: Payroll,
) -> Payroll:
    """Save a payroll record to the database."""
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
    payroll_id: int,
) -> Payroll | None:
    """Retrieve a payroll record by its ID."""
    query = (
        select(Payroll)
        .join(Employee, Payroll.employee_id == Employee.id)
        .where(
            Payroll.id == payroll_id,
            Employee.is_deleted.is_(False),
        )
    )

    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_employee_by_id(
    db: AsyncSession,
    employee_id: int,
) -> Employee | None:
    """Retrieve an active employee with company and designation."""
    query = (
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(
            Employee.id == employee_id,
            Employee.is_deleted.is_(False),
        )
    )

    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_existing_employee_payroll(
    db: AsyncSession,
    employee_id: int,
    month: int,
    year: int,
) -> Payroll | None:
    """Check whether payroll already exists for an employee and period."""
    query = select(Payroll).where(
        Payroll.employee_id == employee_id,
        Payroll.month == month,
        Payroll.year == year,
    )

    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_payroll_records(
    db: AsyncSession,
    *,
    employee_id: int | None = None,
    company_id: int | None = None,
    month: int | None = None,
    year: int | None = None,
    from_month: int | None = None,
    from_year: int | None = None,
    to_month: int | None = None,
    to_year: int | None = None,
    search: str | None = None,
    min_net_payable: Decimal | None = None,
    max_net_payable: Decimal | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[Payroll], int]:
    """Retrieve filtered, sorted and paginated payroll records."""

    # Supported sorting columns
    sort_columns = {
        "id": Payroll.id,
        "employee_id": Payroll.employee_id,
        "salary_profile_id": Payroll.salary_profile_id,
        "status": Payroll.status,
        "employee_name": Payroll.employee_name,
        "employee_code": Payroll.employee_code,
        "month": Payroll.month,
        "year": Payroll.year,
        "pay_date": Payroll.pay_date,
        "paid_days": Payroll.paid_days,
        "lop_days": Payroll.lop_days,
        "basic": Payroll.basic,
        "house_rent_allowance": Payroll.house_rent_allowance,
        "special_allowance": Payroll.special_allowance,
        "gross_earnings": Payroll.gross_earnings,
        "income_tax": Payroll.income_tax,
        "provident_fund": Payroll.provident_fund,
        "employee_esi": Payroll.employee_esi,
        "professional_tax": Payroll.professional_tax,
        "other_deductions": Payroll.other_deductions,
        "total_deductions": Payroll.total_deductions,
        "employer_pf": Payroll.employer_pf,
        "employer_esi": Payroll.employer_esi,
        "total_net_pay": Payroll.total_net_pay,
        "reimbursements": Payroll.reimbursements,
        "total_net_payable": Payroll.total_net_payable,
        "created_at": Payroll.created_at,
        "updated_at": Payroll.updated_at,
    }

    # Validate sorting
    if sort_by not in sort_columns:
        raise ValueError(f"Invalid sort field: {sort_by}")

    if sort_order not in {"asc", "desc"}:
        raise ValueError("sort_order must be 'asc' or 'desc'.")

    # Validate pagination
    if page < 1:
        raise ValueError("Page must be greater than zero.")

    if not 1 <= page_size <= 100:
        raise ValueError("Page size must be between 1 and 100.")

    # Validate individual period filters
    if month is not None and not 1 <= month <= 12:
        raise ValueError("Month must be between 1 and 12.")

    if year is not None and year < 2000:
        raise ValueError("Year must be at least 2000.")

    # Validate date-range filters
    range_values = (
        from_month,
        from_year,
        to_month,
        to_year,
    )

    if any(value is not None for value in range_values):
        if any(value is None for value in range_values):
            raise ValueError(
                "All four date-range parameters must be provided together."
            )

        if not 1 <= from_month <= 12 or not 1 <= to_month <= 12:
            raise ValueError("Range months must be between 1 and 12.")

        if from_year < 2000 or to_year < 2000:
            raise ValueError("Range years must be at least 2000.")

        if (from_year, from_month) > (to_year, to_month):
            raise ValueError("Start period cannot be after end period.")

    if (
        min_net_payable is not None
        and max_net_payable is not None
        and min_net_payable > max_net_payable
    ):
        raise ValueError(
            "Minimum net payable cannot exceed maximum net payable."
        )

    # Base query
    query = (
        select(Payroll)
        .join(Employee, Payroll.employee_id == Employee.id)
        .where(Employee.is_deleted.is_(False))
    )

    # Employee and company filters
    if employee_id is not None:
        query = query.where(Payroll.employee_id == employee_id)

    if company_id is not None:
        query = query.where(Employee.company_id == company_id)

    # Month and year filters
    if month is not None:
        query = query.where(Payroll.month == month)

    if year is not None:
        query = query.where(Payroll.year == year)

    # Inclusive month/year range
    if from_month is not None:
        query = query.where(
            or_(
                Payroll.year > from_year,
                (
                    (Payroll.year == from_year)
                    & (Payroll.month >= from_month)
                ),
            ),
            or_(
                Payroll.year < to_year,
                (
                    (Payroll.year == to_year)
                    & (Payroll.month <= to_month)
                ),
            ),
        )

    # Employee name and code search
    if search and search.strip():
        search_term = f"%{search.strip()}%"

        query = query.where(
            or_(
                Payroll.employee_name.ilike(search_term),
                Payroll.employee_code.ilike(search_term),
            )
        )

    # Net payable filters
    if min_net_payable is not None:
        query = query.where(
            Payroll.total_net_payable >= min_net_payable
        )

    if max_net_payable is not None:
        query = query.where(
            Payroll.total_net_payable <= max_net_payable
        )

    # Count total matching records before pagination
    count_query = select(func.count()).select_from(
        query.order_by(None).subquery()
    )

    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    # Apply sorting
    sort_column = sort_columns[sort_by]

    if sort_order == "asc":
        query = query.order_by(sort_column.asc())
    else:
        query = query.order_by(sort_column.desc())

    # Stable secondary ordering
    query = query.order_by(Payroll.id.desc())

    # Apply pagination
    offset = (page - 1) * page_size

    query = query.offset(offset).limit(page_size)

    result = await db.execute(query)
    records = list(result.scalars().all())

    return records, total


async def get_employee_payroll(
    db: AsyncSession,
    employee_id: int,
) -> list[Payroll]:
    """Retrieve all payroll records for an employee."""
    query = (
        select(Payroll)
        .join(Employee, Payroll.employee_id == Employee.id)
        .where(
            Payroll.employee_id == employee_id,
            Employee.is_deleted.is_(False),
        )
        .order_by(
            Payroll.year.desc(),
            Payroll.month.desc(),
            Payroll.id.desc(),
        )
    )

    result = await db.execute(query)
    return list(result.scalars().all())


async def get_payroll_by_period(
    db: AsyncSession,
    year: int,
    month: int,
    company_id: int | None = None,
) -> list[Payroll]:
    """Retrieve payroll records for a particular month and year."""

    query = (
        select(Payroll)
        .join(Employee, Payroll.employee_id == Employee.id)
        .where(
            Payroll.year == year,
            Payroll.month == month,
            Employee.is_deleted.is_(False),
        )
    )

    if company_id is not None:
        query = query.where(Employee.company_id == company_id)

    query = query.order_by(Payroll.employee_name.asc())

    result = await db.execute(query)
    return list(result.scalars().all())

async def update_payroll_status(
    db: AsyncSession,
    payroll: Payroll,
    new_status: str,
) -> Payroll:
    """Update the status of an existing payroll record."""

    try:
        payroll.status = new_status

        await db.commit()
        await db.refresh(payroll)

        return payroll

    except Exception:
        await db.rollback()
        raise