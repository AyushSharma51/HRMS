from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Company


async def create_company(
    db: AsyncSession,
    company_data: dict,
) -> Company:
    company = Company(**company_data)

    try:
        db.add(company)
        await db.commit()
        await db.refresh(company)
        return company
    except Exception:
        await db.rollback()
        raise


async def get_company_by_id(
    db: AsyncSession,
    company_id: int,
) -> Company | None:
    return await db.get(Company, company_id)


async def get_company_by_code(
    db: AsyncSession,
    code: str,
) -> Company | None:
    result = await db.execute(
        select(Company).where(Company.code == code)
    )
    return result.scalar_one_or_none()


async def get_all_companies(
    db: AsyncSession,
    skip: int = 0,
    limit: int = 100,
) -> list[Company]:
    statement = (
        select(Company)
        .order_by(Company.name)
        .offset(skip)
        .limit(limit)
    )

    result = await db.execute(statement)
    return list(result.scalars().all())


async def update_company(
    db: AsyncSession,
    company: Company,
    update_data: dict,
) -> Company:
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
