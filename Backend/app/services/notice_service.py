from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories import (
    company_repository,
    employee_repository,
    notice_repository,
)
from app.schemas.notice import NoticeCreate, NoticeUpdate


class NoticeNotFoundError(ValueError):
    pass


async def validate_recipient(
    db: AsyncSession,
    employee_id: int,
    company_id: int
) -> None:
    employee = await employee_repository.get_employee_by_id(
        db, employee_id
    )

    if not employee:
        raise ValueError("Employee not found.")

    if employee.company_id != company_id:
        raise ValueError(
            "Employee must belong to the same company."
        )


async def create_notice(
    db: AsyncSession,
    notice_data: NoticeCreate
):
    company = await company_repository.get_company_by_id(
        db, notice_data.company_id
    )

    if not company:
        raise ValueError("Company not found.")

    if notice_data.employee_id is not None:
        await validate_recipient(
            db, notice_data.employee_id, company.id
        )

    return await notice_repository.create_notice(
        db, notice_data.model_dump()
    )


async def get_notice(
    db: AsyncSession,
    notice_id: int
):
    notice = await notice_repository.get_notice_by_id(
        db, notice_id
    )

    if not notice:
        raise NoticeNotFoundError("Notice not found.")

    return notice


async def get_notices(
    db: AsyncSession,
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False
):
    return await notice_repository.get_notices(
        db,
        company_id,
        employee_id,
        include_scheduled
    )


async def update_notice(
    db: AsyncSession,
    notice_id: int,
    notice_data: NoticeUpdate
):
    notice = await get_notice(db, notice_id)

    update_data = notice_data.model_dump(exclude_unset=True)

    audience = update_data.get(
        "audience_type", notice.audience_type
    )

    if audience == "all":
        if update_data.get("employee_id") is not None:
            raise ValueError(
                "employee_id must be empty when audience_type is 'all'."
            )

        update_data["employee_id"] = None

    else:
        employee_id = update_data.get(
            "employee_id", notice.employee_id
        )

        if employee_id is None:
            raise ValueError(
                "employee_id is required for an individual notice."
            )

        await validate_recipient(
            db, employee_id, notice.company_id
        )

    return await notice_repository.update_notice(
        db, notice, update_data
    )


async def delete_notice(
    db: AsyncSession,
    notice_id: int
) -> None:
    notice = await get_notice(db, notice_id)

    await notice_repository.delete_notice(db, notice)
