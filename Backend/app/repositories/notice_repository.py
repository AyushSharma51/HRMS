# Notice repository: database queries for the Notice model.

# Used to get the current time in UTC.
from datetime import datetime, timezone

# or_ combines conditions with OR; select builds SQL SELECT statements.
from sqlalchemy import or_, select
# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Notice database model.
from app.models.notice import Notice


# Inserts a new notice and returns the saved record.
def create_notice(db: Session, notice_data: dict) -> Notice:
    # Create a notice object from the provided data.
    notice = Notice(**notice_data)

    db.add(notice)
    db.commit()
    # Reload to get database-generated values such as the ID.
    db.refresh(notice)

    return notice


# Returns a non-deleted notice by ID, or None.
def get_notice_by_id(db: Session, notice_id: int) -> Notice | None:
    # Retrieve a notice by ID, treating soft-deleted notices as missing.
    statement = select(Notice).where(
        Notice.id == notice_id,
        Notice.is_deleted.is_(False),
    )

    return db.scalar(statement)


# Returns notices, applying only the filters that were given.
def get_notices(
    db: Session,
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
) -> list[Notice]:
    # Start with every notice that has not been soft-deleted.
    statement = select(Notice).where(Notice.is_deleted.is_(False))

    if company_id is not None:
        statement = statement.where(Notice.company_id == company_id)

    # An employee sees company-wide notices plus the ones addressed to them.
    if employee_id is not None:
        statement = statement.where(
            or_(Notice.audience_type == "all", Notice.employee_id == employee_id)
        )

    # Hide notices whose publish time is still in the future.
    if not include_scheduled:
        statement = statement.where(
            or_(
                # No schedule means the notice is published immediately.
                Notice.scheduled_at.is_(None),
                Notice.scheduled_at <= datetime.now(timezone.utc),
            )
        )

    # Pinned notices first, then newest first.
    statement = statement.order_by(
        Notice.is_pinned.desc(), Notice.created_at.desc(), Notice.id.desc()
    )

    return list(db.scalars(statement).all())


# Applies the given changes to a notice and saves them.
def update_notice(db: Session, notice: Notice, update_data: dict) -> Notice:
    # Update only the fields provided by the caller.
    for field, value in update_data.items():
        setattr(notice, field, value)

    db.commit()
    db.refresh(notice)

    return notice


# Soft deletes a notice.
def delete_notice(db: Session, notice: Notice) -> None:
    # Soft delete: keep the row but hide it from all queries.
    notice.is_deleted = True
    db.commit()