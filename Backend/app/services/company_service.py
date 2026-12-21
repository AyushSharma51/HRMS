from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role
from app.models.user import User
from app.repositories import company_repository
from app.schemas.company import CompanyCreate, CompanyUpdate


def ensure_admin(current_user: User) -> None:
    if current_user.role != Role.ADMIN.value:
        raise PermissionError(
            "Only Admin can manage companies."
        )


async def create_company(
    db: AsyncSession,
    company_data: CompanyCreate,
    current_user: User,
):
    ensure_admin(current_user)

    existing_company = await company_repository.get_company_by_code(
        db, company_data.code.strip().upper()
    )

    if existing_company:
        raise ValueError("A company with this code already exists.")

    data = company_data.model_dump()
    data["code"] = data["code"].strip().upper()

    return await company_repository.create_company(db, data)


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


async def get_companies(db: AsyncSession):
    return await company_repository.get_all_companies(db)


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

    update_data = data.model_dump(exclude_unset=True)

    if "code" in update_data:
        new_code = update_data["code"].strip().upper()

        if not new_code:
            raise ValueError("Company code cannot be empty.")

        existing_company = await company_repository.get_company_by_code(
            db, new_code
        )

        if existing_company and existing_company.id != company_id:
            raise ValueError("Company code already exists.")

        update_data["code"] = new_code

    if "name" in update_data:
        update_data["name"] = update_data["name"].strip()

    return await company_repository.update_company(
        db, company, update_data
    )
