
from datetime import datetime, timezone

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.notice import Notice


async def create_notice(
    db: AsyncSession,
    notice_data: dict,
) -> Notice:
    notice = Notice(**notice_data)

    db.add(notice)
    await db.commit()
    await db.refresh(notice)

    return notice


async def get_notice_by_id(
    db: AsyncSession,
    notice_id: int,
) -> Notice | None:
    statement = select(Notice).where(
        Notice.id == notice_id,
        Notice.is_deleted.is_(False),
    )

    result = await db.execute(statement)
    return result.scalar_one_or_none()


async def get_notices(
    db: AsyncSession,
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
) -> list[Notice]:
    statement = select(Notice).where(
        Notice.is_deleted.is_(False)
    )

    if company_id is not None:
        statement = statement.where(
            Notice.company_id == company_id
        )

    if employee_id is not None:
        statement = statement.where(
            or_(
                Notice.audience_type == "all",
                Notice.employee_id == employee_id,
            )
        )

    if not include_scheduled:
        statement = statement.where(
            or_(
                Notice.scheduled_at.is_(None),
                Notice.scheduled_at <= datetime.now(timezone.utc),
            )
        )

    statement = statement.order_by(
        Notice.is_pinned.desc(),
        Notice.created_at.desc(),
        Notice.id.desc(),
    )

    result = await db.execute(statement)
    return list(result.scalars().all())


async def update_notice(
    db: AsyncSession,
    notice: Notice,
    update_data: dict,
) -> Notice:
    for field, value in update_data.items():
        setattr(notice, field, value)

    await db.commit()
    await db.refresh(notice)

    return notice



async def delete_notice(
    db: AsyncSession,
    notice: Notice,
) -> None:
    try:
        await db.delete(notice)
        await db.commit()
    except Exception:
        await db.rollback()
        raise

 
