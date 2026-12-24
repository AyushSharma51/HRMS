
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Company


def create_company(db: Session, company_data: dict) -> Company:
    company = Company(**company_data)

    try:
        db.add(company)
        db.commit()
        db.refresh(company)
        return company# Company repository: database queries for the Company model.

# select builds SQL SELECT statements.
from sqlalchemy import select
# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Company database model.
from app.models import Company


# Inserts a new company and returns the saved record.
def create_company(db: Session, company_data: dict) -> Company:
    # Unpack the dictionary into the model's fields.
    company = Company(**company_data)

    try:
        db.add(company)
        db.commit()
        # Reload to get database-generated values such as the ID.
        db.refresh(company)
        return company
    except Exception:
        # Undo the failed transaction, then pass the error on.
        db.rollback()
        raise


# Returns the company with this ID, or None if not found.
def get_company_by_id(db: Session, company_id: int) -> Company | None:
    return db.get(Company, company_id)


# Returns the company with this code, or None if not found.
def get_company_by_code(db: Session, code: str) -> Company | None:
    statement = select(Company).where(Company.code == code)
    return db.scalar(statement)


# Returns companies sorted by name, one page at a time.
def get_all_companies(
    db: Session,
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

    return list(db.scalars(statement).all())


# Updates an existing company with the given fields.
def update_company(
    db: Session,
    company: Company,
    update_data: dict,
) -> Company:
    # Only these fields may be changed; any other key is ignored.
    allowed_fields = {"name", "code"}

    try:
        for field, value in update_data.items():
            if field in allowed_fields:
                setattr(company, field, value)

        db.commit()
        db.refresh(company)
        return company
    except Exception:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


def get_company_by_id(db: Session, company_id: int) -> Company | None:
    return db.get(Company, company_id)


def get_company_by_code(db: Session, code: str) -> Company | None:
    statement = select(Company).where(Company.code == code)
    return db.scalar(statement)


def get_all_companies(
    db: Session,
    skip: int = 0,
    limit: int = 100,
) -> list[Company]:
    statement = (
        select(Company)
        .order_by(Company.name)
        .offset(skip)
        .limit(limit)
    )

    return list(db.scalars(statement).all())


def update_company(
    db: Session,
    company: Company,
    update_data: dict,
) -> Company:
    allowed_fields = {"name", "code"}

    try:
        for field, value in update_data.items():
            if field in allowed_fields:
                setattr(company, field, value)

        db.commit()
        db.refresh(company)
        return company
    except Exception:
        db.rollback()
        raise
