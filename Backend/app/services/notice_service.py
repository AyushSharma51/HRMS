from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role
from app.core.access_control import (
    check_company_access,
    check_notice_access,
)
from app.models.user import User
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
    company_id: int,
) -> None:
    employee = await employee_repository.get_employee_by_id(
        db, employee_id
    )

    if employee is None:
        raise ValueError("Employee not found.")

    if employee.company_id != company_id:
        raise ValueError(
            "Employee must belong to the same company."
        )


async def create_notice(
    db: AsyncSession,
    notice_data: NoticeCreate,
    current_user: User,
):
    await check_company_access(
        db, current_user, notice_data.company_id
    )

    company = await company_repository.get_company_by_id(
        db, notice_data.company_id
    )

    if company is None:
        raise ValueError("Company not found.")

    if notice_data.employee_id is not None:
        await validate_recipient(
            db,
            notice_data.employee_id,
            company.id,
        )

    return await notice_repository.create_notice(
        db,
        notice_data.model_dump(),
    )


async def get_notice(
    db: AsyncSession,
    notice_id: int,
    current_user: User,
):
    return await check_notice_access(
        db, current_user, notice_id
    )


async def get_notices(
    db: AsyncSession,
    current_user: User,
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
):
    from app.core.access_control import get_user_company_id

    if current_user.role == Role.ADMIN.value:
        return await notice_repository.get_notices(
            db,
            company_id,
            employee_id,
            include_scheduled,
        )

    own_company_id = await get_user_company_id(
        db, current_user
    )

    if company_id is not None and company_id != own_company_id:
        raise PermissionError(
            "You cannot access notices from another company."
        )

    if current_user.role == Role.EMPLOYEE.value:
        if employee_id is not None and employee_id != current_user.employee_id:
            raise PermissionError(
                "You can only access notices intended for you."
            )

        employee_id = current_user.employee_id

    elif current_user.role == Role.HR.value:
        employee_id = None

    return await notice_repository.get_notices(
        db,
        own_company_id,
        employee_id,
        include_scheduled,
    )


async def update_notice(
    db: AsyncSession,
    notice_id: int,
    notice_data: NoticeUpdate,
    current_user: User,
):
    notice = await check_notice_access(
        db, current_user, notice_id
    )

    update_data = notice_data.model_dump(exclude_unset=True)

    new_company_id = update_data.get(
        "company_id",
        notice.company_id,
    )

    await check_company_access(
        db, current_user, new_company_id
    )

    audience = update_data.get(
        "audience_type",
        notice.audience_type,
    )

    if audience == "all":
        if update_data.get("employee_id") is not None:
            raise ValueError(
                "employee_id must be empty when audience_type is 'all'."
            )

        update_data["employee_id"] = None

    else:
        recipient_id = update_data.get(
            "employee_id",
            notice.employee_id,
        )

        if recipient_id is None:
            raise ValueError(
                "employee_id is required for an individual notice."
            )

        await validate_recipient(
            db, recipient_id, new_company_id
        )

    return await notice_repository.update_notice(
        db, notice, update_data
    )


async def delete_notice(
    db: AsyncSession,
    notice_id: int,
    current_user: User,
) -> None:
    notice = await check_notice_access(
        db, current_user, notice_id
    )

    await db.delete(notice)
    await db.commit()
