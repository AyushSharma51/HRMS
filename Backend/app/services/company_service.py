
from sqlalchemy.orm import Session

from app.repositories import company_repository
from app.schemas.company import CompanyCreate, CompanyUpdate


def create_company(db: Session, company_data: CompanyCreate):
    # Check whether the company code already exists.
    existing_company = company_repository.get_company_by_code(
        db, company_data.code.upper()
    )

    if existing_company:
        raise ValueError("A company with this code already exists.")

    data = company_data.model_dump()
    data["code"] = data["code"].upper()

    return company_repository.create_company(db, data)


def get_company(db: Session, company_id: int):
    company = company_repository.get_company_by_id(db, company_id)

    if not company:
        raise ValueError("Company not found.")

    return company


def get_companies(db: Session):
    return company_repository.get_all_companies(db)


def update_company(db: Session, company_id: int, data: CompanyUpdate):
    company = company_repository.get_company_by_id(db, company_id)

    if not company:
        raise ValueError("Company not found")

    update_data = data.model_dump(exclude_unset=True)

    if "code" in update_data:
        new_code = update_data["code"].strip().upper()

        if not new_code:
            raise ValueError("Company code cannot be empty")

        existing_company = company_repository.get_company_by_code(db, new_code)

        if existing_company and existing_company.id != company_id:
            raise ValueError("Company code already exists")

        update_data["code"] = new_code

    if "name" in update_data:
        update_data["name"] = update_data["name"].strip()

    return company_repository.update_company(db, company, update_data)
