from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Company


def create_company(db: Session, company_data: dict) -> Company:
    # Convert the validated dictionary into a SQLAlchemy object.
    company = Company(**company_data)

    db.add(company)
    db.commit()
    db.refresh(company)  # Load database-generated values, such as ID.

    return company


def get_company_by_id(db: Session, company_id: int) -> Company | None:
    # Retrieve a company using its primary key.
    return db.get(Company, company_id)


def get_company_by_code(db: Session, code: str) -> Company | None:
    # Find a company using its unique company code.
    statement = select(Company).where(Company.code == code)
    return db.scalar(statement)


def get_all_companies(db: Session) -> list[Company]:
    # Return all companies in alphabetical order.
    statement = select(Company).order_by(Company.name)
    return list(db.scalars(statement).all())


def update_company(
    db: Session,
    company: Company,
    update_data: dict
) -> Company:
    # Update only the fields provided in the request.
    for field, value in update_data.items():
        setattr(company, field, value)

    db.commit()
    db.refresh(company)

    return company
