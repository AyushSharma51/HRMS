
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.access_control import (
    check_company_access,
    check_designation_access,
)
from app.models.user import User
from app.repositories import (
    company_repository,
    designation_repository,
)
from app.schemas.designation import (
    DesignationCreate,
    DesignationUpdate,
)


async def create_designation(
    db: AsyncSession,
    designation_data: DesignationCreate,
    current_user: User,
):
    await check_company_access(
        db, current_user, designation_data.company_id
    )

    company = await company_repository.get_company_by_id(
        db, designation_data.company_id
    )

    if company is None:
        raise ValueError("Company not found.")

    return await designation_repository.create_designation(
        db, designation_data.model_dump()
    )


async def get_designation(
    db: AsyncSession,
    designation_id: int,
    current_user: User,
):
    return await check_designation_access(
        db, current_user, designation_id
    )


async def get_designations(
    db: AsyncSession,
    company_id: int | None,
    current_user: User,
):
    from app.core.permissions import Role
    from app.core.access_control import get_user_company_id

    if current_user.role == Role.ADMIN.value:
        if company_id is not None:
            return await designation_repository.get_designations_by_company(
                db, company_id
            )

        return await designation_repository.get_all_designations(db)

    own_company_id = await get_user_company_id(db, current_user)

    if company_id is not None and company_id != own_company_id:
        raise PermissionError(
            "You cannot access designations from another company."
        )

    return await designation_repository.get_designations_by_company(
        db, own_company_id
    )


async def update_designation(
    db: AsyncSession,
    designation_id: int,
    designation_data: DesignationUpdate,
    current_user: User,
):
    designation = await check_designation_access(
        db, current_user, designation_id
    )

    update_data = designation_data.model_dump(exclude_unset=True)

    new_company_id = update_data.get(
        "company_id",
        designation.company_id,
    )

    await check_company_access(
        db, current_user, new_company_id
    )

    if new_company_id != designation.company_id:
        company = await company_repository.get_company_by_id(
            db, new_company_id
        )

        if company is None:
            raise ValueError("Company not found.")

    return await designation_repository.update_designation(
        db, designation, update_data
    )
