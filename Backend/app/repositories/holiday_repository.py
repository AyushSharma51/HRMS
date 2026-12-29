# Holiday repository: database queries for the Holiday model.

# Date type used in filters.
from datetime import date

# select builds queries; AsyncSession runs them.
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# Holiday database model.
from app.models import Holiday


# Inserts a new holiday and returns the saved record.
async def create_holiday(
    db: AsyncSession,
    holiday_data: dict,
) -> Holiday:
    holiday = Holiday(**holiday_data)

    try:
        db.add(holiday)
        await db.commit()
        # Reload to get database-generated values such as the ID.
        await db.refresh(holiday)
        return holiday
    except Exception:
        # Undo the failed transaction, then pass the error on.
        await db.rollback()
        raise


# Returns the holiday with this ID, or None.
async def get_holiday_by_id(
    db: AsyncSession,
    holiday_id: int,
) -> Holiday | None:
    result = await db.execute(select(Holiday).where(Holiday.id == holiday_id))
    return result.scalar_one_or_none()


# Returns a company's holiday on the given date, or None.
async def get_holiday_on_date(
    db: AsyncSession,
    company_id: int,
    day: date,
) -> Holiday | None:
    result = await db.execute(
        select(Holiday).where(
            Holiday.company_id == company_id,
            Holiday.holiday_date == day,
        )
    )
    return result.scalar_one_or_none()


# Returns a company's holidays in date order, optionally within a date range.
async def list_holidays(
    db: AsyncSession,
    company_id: int,
    from_date: date | None = None,
    to_date: date | None = None,
) -> list[Holiday]:
    statement = select(Holiday).where(Holiday.company_id == company_id)

    # Both ends of the range are included.
    if from_date is not None:
        statement = statement.where(Holiday.holiday_date >= from_date)
    if to_date is not None:
        statement = statement.where(Holiday.holiday_date <= to_date)

    result = await db.execute(statement.order_by(Holiday.holiday_date))
    return list(result.scalars().all())


# Applies changes to a holiday and saves them.
async def update_holiday(
    db: AsyncSession,
    holiday: Holiday,
    changes: dict,
) -> Holiday:
    for field, value in changes.items():
        setattr(holiday, field, value)

    try:
        await db.commit()
        await db.refresh(holiday)
        return holiday
    except Exception:
        await db.rollback()
        raise


# Permanently deletes a holiday (not a soft delete).
async def delete_holiday(
    db: AsyncSession,
    holiday: Holiday,
) -> None:
    try:
        await db.delete(holiday)
        await db.commit()
    except Exception:
        await db.rollback()
        raise