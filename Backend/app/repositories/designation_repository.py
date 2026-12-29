# Designation repository: database queries for the Designation model.

# select builds queries; AsyncSession runs them.
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# Designation database model.
from app.models import Designation


# Inserts a new designation and returns the saved record.
async def create_designation(
    db: AsyncSession,
    designation_data: dict,
) -> Designation:
    # Unpack the dictionary into the model's fields.
    designation = Designation(**designation_data)

    db.add(designation)
    await db.commit()
    # Reload to get database-generated values such as the ID.
    await db.refresh(designation)

    return designation


# Returns the designation with this ID, or None if not found.
async def get_designation_by_id(
    db: AsyncSession,
    designation_id: int,
) -> Designation | None:
    return await db.get(Designation, designation_id)


# Returns one company's designations, sorted by title.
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


# Returns every designation, sorted by title.
async def get_all_designations(
    db: AsyncSession,
) -> list[Designation]:
    statement = select(Designation).order_by(Designation.title)

    result = await db.execute(statement)
    return list(result.scalars().all())


# Updates an existing designation with the given fields.
async def update_designation(
    db: AsyncSession,
    designation: Designation,
    update_data: dict,
) -> Designation:
    # Set each supplied field on the object.
    for field, value in update_data.items():
        setattr(designation, field, value)

    await db.commit()
    await db.refresh(designation)

    return designation