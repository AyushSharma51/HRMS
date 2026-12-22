from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Holiday


async def create_holiday(
    db: AsyncSession,
    holiday_data: dict,
) -> Holiday:
    holiday = Holiday(**holiday_data)

    try:
        db.add(holiday)
        await db.commit()
        await db.refresh(holiday)
        return holiday
    except Exception:
        await db.rollback()
        raise


async def get_holiday_by_id(
    db: AsyncSession,
    holiday_id: int,
) -> Holiday | None:
    result = await db.execute(select(Holiday).where(Holiday.id == holiday_id))
    return result.scalar_one_or_none()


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


async def list_holidays(
    db: AsyncSession,
    company_id: int,
    from_date: date | None = None,
    to_date: date | None = None,
) -> list[Holiday]:
    statement = select(Holiday).where(Holiday.company_id == company_id)

    if from_date is not None:
        statement = statement.where(Holiday.holiday_date >= from_date)
    if to_date is not None:
        statement = statement.where(Holiday.holiday_date <= to_date)

    result = await db.execute(statement.order_by(Holiday.holiday_date))
    return list(result.scalars().all())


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