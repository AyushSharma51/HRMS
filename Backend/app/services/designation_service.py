
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.access_control import (
    check_company_access,
    check_designation_access,
    get_user_company_id,
)
from app.core.permissions import Role
from app.models.designation import Designation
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
) -> Designation:

    company_id = designation_data.company_id

    await check_company_access(
        db,
        current_user,
        company_id,
    )

    company = await company_repository.get_company_by_id(
        db,
        company_id,
    )

    if company is None:
        raise ValueError("Company not found.")

    return await designation_repository.create_designation(
        db,
        designation_data.model_dump(),
    )


async def get_designation(
    db: AsyncSession,
    designation_id: int,
    current_user: User,
) -> Designation:

    return await check_designation_access(
        db,
        current_user,
        designation_id,
    )


async def get_designations(
    db: AsyncSession,
    company_id: int | None,
    current_user: User,
) -> list[Designation]:
    """Retrieve designations based on the user's role and company."""

    if current_user.role == Role.ADMIN.value:

        if company_id is not None:
            return await designation_repository.get_designations_by_company(
                db,
                company_id,
            )

        return await designation_repository.get_all_designations(db)

    own_company_id = await get_user_company_id(
        db,
        current_user,
    )

    if not own_company_id:
        raise PermissionError(
            "Your account is not associated with a company."
        )

    if company_id is not None and company_id != own_company_id:
        raise PermissionError(
            "You cannot access designations from another company."
        )

    return await designation_repository.get_designations_by_company(
        db,
        own_company_id,
    )


async def update_designation(
    db: AsyncSession,
    designation_id: int,
    designation_data: DesignationUpdate,
    current_user: User,
) -> Designation:
    """Update a designation after checking company permissions."""

    designation = await check_designation_access(
        db,
        current_user,
        designation_id,
    )

    update_data = designation_data.model_dump(
        exclude_unset=True,
    )

    if not update_data:
        raise ValueError("No fields provided for update.")

    new_company_id = update_data.get(
        "company_id",
        designation.company_id,
    )

    await check_company_access(
        db,
        current_user,
        new_company_id,
    )

    if new_company_id != designation.company_id:

        company = await company_repository.get_company_by_id(
            db,
            new_company_id,
        )

        if company is None:
            raise ValueError("Company not found.")

    return await designation_repository.update_designation(
        db,
        designation,
        update_data,
    )
