# Company repository: database queries for the Company model.

# select builds queries; AsyncSession runs them.
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# Company database model.
from app.models import Company


# Inserts a new company and returns the saved record.
async def create_company(
    db: AsyncSession,
    company_data: dict,
) -> Company:
    # Unpack the dictionary into the model's fields.
    company = Company(**company_data)

    try:
        db.add(company)
        await db.commit()
        # Reload to get database-generated values such as the ID.
        await db.refresh(company)
        return company
    except Exception:
        # Undo the failed transaction, then pass the error on.
        await db.rollback()
        raise


# Returns the company with this ID, or None if not found.
async def get_company_by_id(
    db: AsyncSession,
    company_id: int,
) -> Company | None:
    return await db.get(Company, company_id)


# Returns the company with this code, or None if not found.
async def get_company_by_code(
    db: AsyncSession,
    code: str,
) -> Company | None:
    result = await db.execute(
        select(Company).where(Company.code == code)
    )
    return result.scalar_one_or_none()


# Returns companies sorted by name, one page at a time.
async def get_all_companies(
    db: AsyncSession,
    skip: int = 0,
    limit: int = 100,
) -> list[Company]:
    # skip and limit control pagination.
    statement = (
        select(Company)
        .order_by(Company.name)
        .offset(skip)
        .limit(limit)
    )

    result = await db.execute(statement)
    return list(result.scalars().all())


# Updates an existing company with the given fields.
async def update_company(
    db: AsyncSession,
    company: Company,
    update_data: dict,
) -> Company:
    # Only these fields may be changed; any other key is ignored.
    allowed_fields = {"name", "code"}

    try:
        for field, value in update_data.items():
            if field in allowed_fields:
                setattr(company, field, value)

        await db.commit()
        await db.refresh(company)
        return company
    except Exception:
        await db.rollback()
        raise