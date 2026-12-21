from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories import company_repository, designation_repository
from app.schemas.designation import DesignationCreate, DesignationUpdate


async def create_designation(
    db: AsyncSession,
    designation_data: DesignationCreate
):
    company = await company_repository.get_company_by_id(
        db, designation_data.company_id
    )

    if not company:
        raise ValueError("Company not found.")

    data = designation_data.model_dump()

    return await designation_repository.create_designation(
        db, data
    )


async def get_designation(
    db: AsyncSession,
    designation_id: int
):
    designation = await designation_repository.get_designation_by_id(
        db, designation_id
    )

    if not designation:
        raise ValueError("Designation not found.")

    return designation


async def get_designations(
    db: AsyncSession,
    company_id: int | None = None
):
    if company_id is not None:
        return await designation_repository.get_designations_by_company(
            db, company_id
        )

    return await designation_repository.get_all_designations(db)


async def update_designation(
    db: AsyncSession,
    designation_id: int,
    designation_data: DesignationUpdate
):
    designation = await get_designation(db, designation_id)

    update_data = designation_data.model_dump(exclude_unset=True)

    return await designation_repository.update_designation(
        db, designation, update_data
    )
