from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Designation


async def create_designation(
    db: AsyncSession,
    designation_data: dict,
) -> Designation:
    designation = Designation(**designation_data)

    db.add(designation)
    await db.commit()
    await db.refresh(designation)

    return designation


async def get_designation_by_id(
    db: AsyncSession,
    designation_id: int,
) -> Designation | None:
    return await db.get(Designation, designation_id)


async def get_designations_by_company(
    db: AsyncSession,
    company_id: int,
) -> list[Designation]:
    statement = (
        select(Designation)
        .where(Designation.company_id == company_id)
        .order_by(Designation.title)
    )

    result = await db.execute(statement)
    return list(result.scalars().all())


async def get_all_designations(
    db: AsyncSession,
) -> list[Designation]:
    statement = select(Designation).order_by(Designation.title)

    result = await db.execute(statement)
    return list(result.scalars().all())


async def update_designation(
    db: AsyncSession,
    designation: Designation,
    update_data: dict,
) -> Designation:
    for field, value in update_data.items():
        setattr(designation, field, value)

    await db.commit()
    await db.refresh(designation)

    return designation
