# Notice repository: database queries for the Notice model.

# Used for the current time in UTC.
from datetime import datetime, timezone

# Query tools and the async database session type.
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

# Notice database model.
from app.models.notice import Notice


# Inserts a new notice and returns the saved record.
async def create_notice(
    db: AsyncSession,
    notice_data: dict,
) -> Notice:
    notice = Notice(**notice_data)

    try:
        db.add(notice)
        await db.commit()
        # Reload to get database-generated values such as the ID.
        await db.refresh(notice)
        return notice
    except Exception:
        # Undo the failed transaction, then pass the error on.
        await db.rollback()
        raise


# Returns a non-deleted notice by ID, or None.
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


# Returns one page of filtered notices and the total count.
async def get_notices(
    db: AsyncSession,
    *,
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
    search: str | None = None,
    category: str | None = None,
    audience_type: str | None = None,
    is_important: bool | None = None,
    is_pinned: bool | None = None,
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[Notice], int]:

    # Conditions are shared by the count query and the data query.
    conditions = [
        Notice.is_deleted.is_(False)
    ]

    if company_id is not None:
        conditions.append(
            Notice.company_id == company_id
        )

    # Company-wide notices plus the ones addressed to this employee.
    if employee_id is not None:
        conditions.append(
            or_(
                Notice.audience_type == "all",
                Notice.employee_id == employee_id,
            )
        )

    # Hide notices whose publish time is still in the future.
    if not include_scheduled:
        conditions.append(
            or_(
                Notice.scheduled_at.is_(None),
                Notice.scheduled_at <= datetime.now(timezone.utc),
            )
        )

    # Case-insensitive search in the title and body.
    if search:
        search_term = f"%{search.strip()}%"
        conditions.append(
            or_(
                Notice.title.ilike(search_term),
                Notice.body.ilike(search_term),
            )
        )

    if category is not None:
        conditions.append(
            Notice.category == category
        )

    if audience_type is not None:
        conditions.append(
            Notice.audience_type == audience_type
        )

    if is_important is not None:
        conditions.append(
            Notice.is_important.is_(is_important)
        )

    if is_pinned is not None:
        conditions.append(
            Notice.is_pinned.is_(is_pinned)
        )

    # Creation date range, both ends included.
    if created_from is not None:
        conditions.append(
            Notice.created_at >= created_from
        )

    if created_to is not None:
        conditions.append(
            Notice.created_at <= created_to
        )

    # Total count before applying pagination.
    count_statement = (
        select(func.count())
        .select_from(Notice)
        .where(*conditions)
    )

    total = await db.scalar(count_statement) or 0

    # Whitelisted sorting fields.
    sort_columns = {
        "title": Notice.title,
        "created_at": Notice.created_at,
        "scheduled_at": Notice.scheduled_at,
        "is_important": Notice.is_important,
        "is_pinned": Notice.is_pinned,
    }

    # An unknown field raises KeyError; the route restricts the allowed values.
    sort_column = sort_columns[sort_by]

    # Empty values go last in either direction.
    if sort_order == "asc":
        ordering = sort_column.asc().nulls_last()
    else:
        ordering = sort_column.desc().nulls_last()

    # Pinned notices always come first; the ID breaks ties.
    statement = (
        select(Notice)
        .where(*conditions)
        .order_by(
            Notice.is_pinned.desc(),
            ordering,
            Notice.id.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )

    result = await db.execute(statement)
    notices = list(result.scalars().all())

    return notices, total


# Applies the given changes to a notice and saves them.
async def update_notice(
    db: AsyncSession,
    notice: Notice,
    update_data: dict,
) -> Notice:
    try:
        for field, value in update_data.items():
            setattr(notice, field, value)

        await db.commit()
        await db.refresh(notice)

        return notice
    except Exception:
        await db.rollback()
        raise


# Soft deletes a notice.
async def delete_notice(
    db: AsyncSession,
    notice: Notice,
) -> None:
    try:
        # Soft delete: keep the record in the database.
        notice.is_deleted = True
        await db.commit()
    except Exception:
        await db.rollback()
        raise