from sqlalchemy.orm import Session

from app.repositories import (
    company_repository,
    employee_repository,
    notice_repository,
)
from app.schemas.notice import NoticeCreate, NoticeUpdate


class NoticeNotFoundError(ValueError):
    # Separate error type so routes can return 404 instead of 400.
    pass


def validate_recipient(db: Session, employee_id: int, company_id: int) -> None:
    # The recipient must exist and belong to the notice's company.
    employee = employee_repository.get_employee_by_id(db, employee_id)

    if not employee:
        raise ValueError("Employee not found.")

    if employee.company_id != company_id:
        raise ValueError("Employee must belong to the same company.")


def create_notice(db: Session, notice_data: NoticeCreate):
    # Verify that the company exists.
    company = company_repository.get_company_by_id(db, notice_data.company_id)

    if not company:
        raise ValueError("Company not found.")

    if notice_data.employee_id is not None:
        validate_recipient(db, notice_data.employee_id, company.id)

    return notice_repository.create_notice(db, notice_data.model_dump())


def get_notice(db: Session, notice_id: int):
    # Fetch one notice or raise if it is missing or deleted.
    notice = notice_repository.get_notice_by_id(db, notice_id)

    if not notice:
        raise NoticeNotFoundError("Notice not found.")

    return notice


def get_notices(
    db: Session,
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
):
    # Pass the filters through to the repository.
    return notice_repository.get_notices(
        db, company_id, employee_id, include_scheduled
    )


def update_notice(db: Session, notice_id: int, notice_data: NoticeUpdate):
    notice = get_notice(db, notice_id)

    update_data = notice_data.model_dump(exclude_unset=True)

    # Work out the audience as it will be after the update.
    audience = update_data.get("audience_type", notice.audience_type)

    if audience == "all":
        if update_data.get("employee_id") is not None:
            raise ValueError("employee_id must be empty when audience_type is 'all'.")

        # Switching to a company-wide notice clears the old recipient.
        update_data["employee_id"] = None
    else:
        employee_id = update_data.get("employee_id", notice.employee_id)

        if employee_id is None:
            raise ValueError("employee_id is required for an individual notice.")

        validate_recipient(db, employee_id, notice.company_id)

    return notice_repository.update_notice(db, notice, update_data)


def delete_notice(db: Session, notice_id: int) -> None:
    # Make sure the notice exists, then soft delete it.
    notice = get_notice(db, notice_id)
    notice_repository.delete_notice(db, notice)