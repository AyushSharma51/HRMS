# Company service: business rules for creating, reading and updating companies.

# Async database session type.
from sqlalchemy.ext.asyncio import AsyncSession

# Roles, User model, company queries and request schemas.
from app.core.permissions import Role
from app.models.user import User
from app.repositories import company_repository
from app.schemas.company import CompanyCreate, CompanyUpdate


# Raises PermissionError unless the user is an Admin.
def ensure_admin(current_user: User) -> None:
    if current_user.role != Role.ADMIN.value:
        raise PermissionError(
            "Only Admin can manage companies."
        )


# Creates a company (Admin only). The code must be unique.
async def create_company(
    db: AsyncSession,
    company_data: CompanyCreate,
    current_user: User,
):
    ensure_admin(current_user)

    # Compare the trimmed, uppercase form of the code.
    existing_company = await company_repository.get_company_by_code(
        db, company_data.code.strip().upper()
    )

    if existing_company:
        raise ValueError("A company with this code already exists.")

    # Convert the schema to a dictionary and store the code in the same form.
    data = company_data.model_dump()
    data["code"] = data["code"].strip().upper()

    return await company_repository.create_company(db, data)


# Returns one company by ID. Raises ValueError if it does not exist.
async def get_company(
    db: AsyncSession,
    company_id: int,
):
    company = await company_repository.get_company_by_id(
        db, company_id
    )

    if company is None:
        raise ValueError("Company not found.")

    return company


# Returns companies; role filtering is done by the route.
async def get_companies(db: AsyncSession):
    return await company_repository.get_all_companies(db)


# Updates only the fields sent in the request (Admin only).
async def update_company(
    db: AsyncSession,
    company_id: int,
    data: CompanyUpdate,
    current_user: User,
):
    ensure_admin(current_user)

    company = await company_repository.get_company_by_id(
        db, company_id
    )

    if company is None:
        raise ValueError("Company not found.")

    # exclude_unset=True skips fields the client did not send.
    update_data = data.model_dump(exclude_unset=True)

    if "code" in update_data:
        new_code = update_data["code"].strip().upper()

        if not new_code:
            raise ValueError("Company code cannot be empty.")

        existing_company = await company_repository.get_company_by_code(
            db, new_code
        )

        # A company may keep its own code, but not take another company's.
        if existing_company and existing_company.id != company_id:
            raise ValueError("Company code already exists.")

        update_data["code"] = new_code

    if "name" in update_data:
        # Remove extra spaces from the name.
        update_data["name"] = update_data["name"].strip()

    return await company_repository.update_company(
        db, company, update_data
    )