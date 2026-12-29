from datetime import date

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Employee, LeaveRequest
# Whitelist of sortable columns (same pattern as attendance_repository.py).
# Keys are the API strings; values are column objects, never user input.
SORTABLE_COLUMNS = {
    "from_date": LeaveRequest.from_date,
    "to_date": LeaveRequest.to_date,
    "total_days": LeaveRequest.total_days,
    "created_at": LeaveRequest.created_at,
}

async def create_leave_request(
    db: AsyncSession,
    leave_data: dict,
) -> LeaveRequest:
    leave = LeaveRequest(**leave_data)

    try:
        db.add(leave)
        await db.flush()

        leave_id = leave.id
        await db.commit()

        result = await db.execute(
            select(LeaveRequest)
            .options(selectinload(LeaveRequest.employee))
            .where(LeaveRequest.id == leave_id)
        )

        return result.scalar_one()

    except Exception:
        await db.rollback()
        raise


async def get_leave_by_id(
    db: AsyncSession,
    leave_id: int,
) -> LeaveRequest | None:
    result = await db.execute(
        select(LeaveRequest)
        .options(selectinload(LeaveRequest.employee))
        .where(LeaveRequest.id == leave_id)
    )
    return result.scalar_one_or_none()


async def get_overlapping_leave(
    db: AsyncSession,
    employee_id: int,
    from_date: date,
    to_date: date,
) -> LeaveRequest | None:
    result = await db.execute(
        select(LeaveRequest).where(
            LeaveRequest.employee_id == employee_id,
            LeaveRequest.status.in_(("pending", "approved")),
            LeaveRequest.from_date <= to_date,
            LeaveRequest.to_date >= from_date,
        )
    )
    return result.scalars().first()


async def sum_leave_days(
    db: AsyncSession,
    employee_id: int,
    leave_type: str,
    year: int,
    statuses: tuple[str, ...],
) -> int:
    result = await db.execute(
        select(func.coalesce(func.sum(LeaveRequest.total_days), 0)).where(
            LeaveRequest.employee_id == employee_id,
            LeaveRequest.leave_type == leave_type,
            LeaveRequest.status.in_(statuses),
            LeaveRequest.from_date <= date(year, 12, 31),
            LeaveRequest.to_date >= date(year, 1, 1),
        )
    )
    return int(result.scalar_one())


async def list_my_leaves(
    db: AsyncSession,
    employee_id: int,
    year: int | None = None,
    status: str | None = None,
    leave_type: str | None = None,
    sort_by: str = "from_date",
    sort_order: str = "desc",
    offset: int = 0,
    limit: int | None = None,
) -> list[LeaveRequest]:
    statement = (
        select(LeaveRequest)
        .options(selectinload(LeaveRequest.employee))
        .where(LeaveRequest.employee_id == employee_id)
    )

    if year is not None:
        statement = statement.where(
            LeaveRequest.from_date <= date(year, 12, 31),
            LeaveRequest.to_date >= date(year, 1, 1),
        )

    if status is not None:
        statement = statement.where(LeaveRequest.status == status)

    if leave_type is not None:
        statement = statement.where(LeaveRequest.leave_type == leave_type)

    sort_column = SORTABLE_COLUMNS.get(sort_by, LeaveRequest.from_date)
    ordering = (
        sort_column.asc() if sort_order == "asc" else sort_column.desc()
    )

    statement = statement.order_by(ordering, LeaveRequest.id.desc())

    if limit is not None:
        statement = statement.offset(offset).limit(limit)

    result = await db.execute(statement)
    return list(result.scalars().all())


async def list_leaves(
    db: AsyncSession,
    company_id: int | None = None,
    employee_id: int | None = None,
    leave_type: str | None = None,
    status: str | None = None,
    year: int | None = None,
    offset: int = 0,
    limit: int = 50,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> tuple[list[LeaveRequest], int]:
    conditions = []

    if company_id is not None:
        conditions.append(Employee.company_id == company_id)

    if employee_id is not None:
        conditions.append(LeaveRequest.employee_id == employee_id)

    if leave_type is not None:
        conditions.append(LeaveRequest.leave_type == leave_type)

    if status is not None:
        conditions.append(LeaveRequest.status == status)

    if year is not None:
        conditions.append(LeaveRequest.from_date <= date(year, 12, 31))
        conditions.append(LeaveRequest.to_date >= date(year, 1, 1))

    count_statement = (
        select(func.count())
        .select_from(LeaveRequest)
        .join(Employee, LeaveRequest.employee_id == Employee.id)
    )
    if conditions:
        count_statement = count_statement.where(*conditions)

    total = await db.scalar(count_statement) or 0

    statement = (
        select(LeaveRequest)
        .join(Employee, LeaveRequest.employee_id == Employee.id)
        .options(selectinload(LeaveRequest.employee))
    )
    if conditions:
        statement = statement.where(*conditions)

    sort_column = SORTABLE_COLUMNS.get(sort_by, LeaveRequest.created_at)
    ordering = (
        sort_column.asc() if sort_order == "asc" else sort_column.desc()
    )

    result = await db.execute(
        statement.order_by(ordering, LeaveRequest.id.desc())
        .offset(offset)
        .limit(limit)
    )
    return list(result.scalars().all()), total


async def update_leave(
    db: AsyncSession,
    leave: LeaveRequest,
    changes: dict,
) -> LeaveRequest:
    leave_id = leave.id

    for field, value in changes.items():
        setattr(leave, field, value)

    try:
        await db.commit()

        result = await db.execute(
            select(LeaveRequest)
            .options(selectinload(LeaveRequest.employee))
            .where(LeaveRequest.id == leave_id)
        )

        return result.scalar_one()

    except Exception:
        await db.rollback()
        raise