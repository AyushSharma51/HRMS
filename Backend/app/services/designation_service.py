# Designation service: business rules and permission checks for designations.

# Async database session type.
from sqlalchemy.ext.asyncio import AsyncSession

# Helpers that limit a user to what they are allowed to access.
from app.core.access_control import (
    check_company_access,
    check_designation_access,
    get_user_company_id,
)
# Roles, models, repositories and request schemas.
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


# Creates a designation in a company the user may access.
async def create_designation(
    db: AsyncSession,
    designation_data: DesignationCreate,
    current_user: User,
) -> Designation:

    company_id = designation_data.company_id

    # Check permission first.
    await check_company_access(
        db,
        current_user,
        company_id,
    )

    # Then make sure the company exists.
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


# Returns one designation; the access check also loads it.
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

    # Admins can see one company or all of them.
    if current_user.role == Role.ADMIN.value:

        if company_id is not None:
            return await designation_repository.get_designations_by_company(
                db,
                company_id,
            )

        return await designation_repository.get_all_designations(db)

    # Everyone else is limited to their own company.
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

    # Keep only the fields the client actually sent.
    update_data = designation_data.model_dump(
        exclude_unset=True,
    )

    if not update_data:
        raise ValueError("No fields provided for update.")

    # The company the designation will belong to after the update.
    new_company_id = update_data.get(
        "company_id",
        designation.company_id,
    )

    # The user must also have access to that company.
    await check_company_access(
        db,
        current_user,
        new_company_id,
    )

    # Confirm the company exists only if it is changing.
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