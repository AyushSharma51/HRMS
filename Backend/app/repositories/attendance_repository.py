
# Attendance repository: database queries for attendance records and corrections.

# Date type used in filters.
from datetime import date

# Query tools, async session and eager loading of related records.
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

# Database models.
from app.models import AttendanceCorrection, AttendanceRecord, Employee


async def create_record(
        db: AsyncSession,
        record_data: dict,
    ) -> AttendanceRecord:
        record = AttendanceRecord(**record_data)

        try:
            db.add(record)
            await db.commit()

            result = await db.execute(
                select(AttendanceRecord)
                .options(selectinload(AttendanceRecord.employee))
                .where(AttendanceRecord.id == record.id)
            )

            return result.scalar_one()

        except Exception:
            await db.rollback()
            raise


# Returns a record with its employee, or None.
async def get_record_by_id(
    db: AsyncSession,
    record_id: int,
) -> AttendanceRecord | None:
    result = await db.execute(
        select(AttendanceRecord)
        .options(selectinload(AttendanceRecord.employee))
        .where(AttendanceRecord.id == record_id)
    )
    return result.scalar_one_or_none()


# Returns an employee's record for one date, or None.
async def get_record_for_day(
    db: AsyncSession,
    employee_id: int,
    work_date: date,
) -> AttendanceRecord | None:
    result = await db.execute(
        select(AttendanceRecord).where(
            AttendanceRecord.employee_id == employee_id,
            AttendanceRecord.work_date == work_date,
        )
    )
    return result.scalar_one_or_none()


# Adds the given filters to a query that is joined with Employee.
def _apply_record_filters(
    statement,
    company_id: int | None,
    employee_id: int | None,
    from_date: date | None,
    to_date: date | None,
    status: str | None,
    work_mode: str | None = None,
    search: str | None = None,
):
    if company_id is not None:
        statement = statement.where(Employee.company_id == company_id)

    # Always hide records of deleted employees.
    statement = statement.where(Employee.is_deleted.is_(False))

    if employee_id is not None:
        statement = statement.where(AttendanceRecord.employee_id == employee_id)

    if from_date is not None:
        statement = statement.where(AttendanceRecord.work_date >= from_date)

    if to_date is not None:
        statement = statement.where(AttendanceRecord.work_date <= to_date)

    if status is not None:
        statement = statement.where(AttendanceRecord.status == status)

    if work_mode is not None:
        statement = statement.where(AttendanceRecord.work_mode == work_mode)

    # Search matches first name, last name or employee code.
    if search:
        term = f"%{search.strip()}%"
        statement = statement.where(
            or_(
                Employee.first_name.ilike(term),
                Employee.last_name.ilike(term),
                Employee.employee_code.ilike(term),
            )
        )

    return statement


# Allowed sort options; anything else falls back to work_date.
SORTABLE_COLUMNS = {
    "work_date": AttendanceRecord.work_date,
    "check_in_at": AttendanceRecord.check_in_at,
    "check_out_at": AttendanceRecord.check_out_at,
    "status": AttendanceRecord.status,
    "work_mode": AttendanceRecord.work_mode,
    "total_minutes": AttendanceRecord.total_minutes,
    "employee_id": AttendanceRecord.employee_id,
    "employee_name": Employee.first_name,
    "employee_code": Employee.employee_code,
    "created_at": AttendanceRecord.created_at,
}


# Sorts by the chosen column, with the ID as a tie-breaker.
def _apply_record_sort(statement, sort_by: str, sort_order: str):
    column = SORTABLE_COLUMNS.get(sort_by, AttendanceRecord.work_date)
    order = column.asc() if sort_order == "asc" else column.desc()
    tiebreaker = (
        AttendanceRecord.id.asc()
        if sort_order == "asc"
        else AttendanceRecord.id.desc()
    )
    return statement.order_by(order, tiebreaker)


# Returns a filtered, sorted page of records.
async def list_records(
    db: AsyncSession,
    company_id: int | None,
    employee_id: int | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
    status: str | None = None,
    work_mode: str | None = None,
    search: str | None = None,
    sort_by: str = "work_date",
    sort_order: str = "desc",
    offset: int = 0,
    limit: int = 50,
) -> list[AttendanceRecord]:
    statement = _apply_record_filters(
        select(AttendanceRecord)
        .join(Employee, AttendanceRecord.employee_id == Employee.id)
        .options(selectinload(AttendanceRecord.employee)),
        company_id,
        employee_id,
        from_date,
        to_date,
        status,
        work_mode,
        search,
    )

    result = await db.execute(
        _apply_record_sort(statement, sort_by, sort_order)
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all())


# Counts records matching the same filters, for pagination.
async def count_records(
    db: AsyncSession,
    company_id: int | None,
    employee_id: int | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
    status: str | None = None,
    work_mode: str | None = None,
    search: str | None = None,
) -> int:
    statement = _apply_record_filters(
        select(func.count(AttendanceRecord.id))
        .join(Employee, AttendanceRecord.employee_id == Employee.id),
        company_id,
        employee_id,
        from_date,
        to_date,
        status,
        work_mode,
        search,
    )

    result = await db.execute(statement)
    return result.scalar_one()


# Totals per status for one employee; to_date is excluded.
async def monthly_summary(
    db: AsyncSession,
    employee_id: int,
    from_date: date,
    to_date: date,
) -> list[tuple]:
    result = await db.execute(
        select(
            AttendanceRecord.status,
            func.count(AttendanceRecord.id),
            func.coalesce(func.sum(AttendanceRecord.total_minutes), 0),
            func.coalesce(func.sum(AttendanceRecord.overtime_minutes), 0),
        )
        .where(
            AttendanceRecord.employee_id == employee_id,
            AttendanceRecord.work_date >= from_date,
            AttendanceRecord.work_date < to_date,
        )
        .group_by(AttendanceRecord.status)
    )

    return list(result.all())


# Number of records per status for a company on one day.
async def status_counts(
    db: AsyncSession,
    company_id: int,
    day: date,
) -> dict[str, int]:
    result = await db.execute(
        select(AttendanceRecord.status, func.count(AttendanceRecord.id))
        .join(Employee, AttendanceRecord.employee_id == Employee.id)
        .where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False),
            AttendanceRecord.work_date == day,
        )
        .group_by(AttendanceRecord.status)
    )

    return dict(result.all())


# Average minutes worked for a company on one day (0 if none).
async def average_minutes(
    db: AsyncSession,
    company_id: int,
    day: date,
) -> float:
    result = await db.execute(
        select(func.coalesce(func.avg(AttendanceRecord.total_minutes), 0))
        .join(Employee, AttendanceRecord.employee_id == Employee.id)
        .where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False),
            AttendanceRecord.work_date == day,
        )
    )

    return float(result.scalar_one())


async def update_record(
        db: AsyncSession,
        record: AttendanceRecord,
        changes: dict,
    ) -> AttendanceRecord:
        for field, value in changes.items():
            setattr(record, field, value)

        try:
            await db.commit()

            result = await db.execute(
                select(AttendanceRecord)
                .options(selectinload(AttendanceRecord.employee))
                .where(AttendanceRecord.id == record.id)
            )

            return result.scalar_one()

        except Exception:
            await db.rollback()
            raise


# Inserts a new correction request and loads its employee.
async def create_correction(
    db: AsyncSession,
    correction_data: dict,
) -> AttendanceCorrection:
    correction = AttendanceCorrection(**correction_data)

    try:
        db.add(correction)
        await db.commit()

        result = await db.execute(
            select(AttendanceCorrection)
            .options(selectinload(AttendanceCorrection.employee))
            .where(AttendanceCorrection.id == correction.id)
        )

        return result.scalar_one()

    except Exception:
        await db.rollback()
        raise


# Returns a correction with its employee, or None.
async def get_correction_by_id(
    db: AsyncSession,
    correction_id: int,
) -> AttendanceCorrection | None:
    result = await db.execute(
        select(AttendanceCorrection)
        .options(selectinload(AttendanceCorrection.employee))
        .where(AttendanceCorrection.id == correction_id)
    )

    return result.scalar_one_or_none()


# Returns a pending correction for an employee and date, or None.
async def get_pending_correction_for_day(
    db: AsyncSession,
    employee_id: int,
    work_date: date,
) -> AttendanceCorrection | None:
    result = await db.execute(
        select(AttendanceCorrection).where(
            AttendanceCorrection.employee_id == employee_id,
            AttendanceCorrection.work_date == work_date,
            AttendanceCorrection.status == "pending",
        )
    )

    return result.scalar_one_or_none()


# Returns correction requests with employee details, newest first.
async def list_corrections(
    db: AsyncSession,
    company_id: int | None = None,
    status: str | None = None,
    employee_id: int | None = None,
    offset: int = 0,
    limit: int = 50,
) -> list[AttendanceCorrection]:
    statement = (
        select(AttendanceCorrection)
        .options(selectinload(AttendanceCorrection.employee))
    )

    if company_id is not None:
        statement = statement.join(
            Employee,
            AttendanceCorrection.employee_id == Employee.id,
        ).where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False),
        )

    if status is not None:
        statement = statement.where(
            AttendanceCorrection.status == status
        )

    if employee_id is not None:
        statement = statement.where(
            AttendanceCorrection.employee_id == employee_id
        )

    result = await db.execute(
        statement
        .order_by(AttendanceCorrection.created_at.desc())
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all())


# Applies changes to a correction and saves it.
async def update_correction(
    db: AsyncSession,
    correction: AttendanceCorrection,
    changes: dict,
) -> AttendanceCorrection:
    for field, value in changes.items():
        setattr(correction, field, value)

    try:
        await db.commit()

        result = await db.execute(
            select(AttendanceCorrection)
            .options(selectinload(AttendanceCorrection.employee))
            .where(AttendanceCorrection.id == correction.id)
        )

        return result.scalar_one()

    except Exception:
        await db.rollback()
        raise
