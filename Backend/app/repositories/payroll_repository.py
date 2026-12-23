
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
    """Retrieve filtered and paginated payroll records."""

    sort_columns = {
        "id": Payroll.id,
        "employee_id": Payroll.employee_id,
        "employee_name": Payroll.employee_name,
        "month": Payroll.month,
        "year": Payroll.year,
        "basic": Payroll.basic,
        "gross_earnings": Payroll.gross_earnings,
        "total_deductions": Payroll.total_deductions,
        "total_net_payable": Payroll.total_net_payable,
        "created_at": Payroll.created_at,
    }

    if sort_by not in sort_columns:
        raise ValueError(f"Invalid sort field: {sort_by}")

    if sort_order not in {"asc", "desc"}:
        raise ValueError("sort_order must be 'asc' or 'desc'")

    if page < 1 or page_size < 1:
        raise ValueError("Page and page_size must be greater than zero.")

    query = (
        select(Payroll)
        .join(Employee, Payroll.employee_id == Employee.id)
        .where(Employee.is_deleted.is_(False))
    )

    if employee_id is not None:
        query = query.where(Payroll.employee_id == employee_id)

    if company_id is not None:
        query = query.where(Employee.company_id == company_id)

    if month is not None:
        query = query.where(Payroll.month == month)

    if year is not None:
        query = query.where(Payroll.year == year)

    # Inclusive month/year range.
    if (
        from_month is not None
        and from_year is not None
        and to_month is not None
        and to_year is not None
    ):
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

    if search and search.strip():
        search_term = f"%{search.strip()}%"
        query = query.where(
            or_(
                Payroll.employee_name.ilike(search_term),
                Payroll.employee_code.ilike(search_term),
            )
        )

    if min_net_payable is not None:
        query = query.where(
            Payroll.total_net_payable >= min_net_payable
        )

    if max_net_payable is not None:
        query = query.where(
            Payroll.total_net_payable <= max_net_payable
        )

    # Count before pagination.
    count_query = select(func.count()).select_from(
        query.order_by(None).subquery()
    )

    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    # Sorting.
    sort_column = sort_columns[sort_by]

    if sort_order == "asc":
        query = query.order_by(sort_column.asc())
    else:
        query = query.order_by(sort_column.desc())

    # Stable secondary ordering.
    query = query.order_by(Payroll.id.desc())

    # Pagination.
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
