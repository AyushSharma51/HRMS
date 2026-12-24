# Company service: business rules for creating, reading and updating companies.

# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Data access layer for company queries.
from app.repositories import company_repository
# Request schemas for creating and updating a company.
from app.schemas.company import CompanyCreate, CompanyUpdate


# Creates a new company. Raises ValueError if the code is already taken.
def create_company(db: Session, company_data: CompanyCreate):
    # Check whether the company code already exists.
    existing_company = company_repository.get_company_by_code(
        db, company_data.code.upper()
    )

    if existing_company:
        raise ValueError("A company with this code already exists.")

    # Convert the schema to a dictionary so it can be modified.
    data = company_data.model_dump()
    # Company codes are stored in uppercase.
    data["code"] = data["code"].upper()

    return company_repository.create_company(db, data)


# Returns one company by ID. Raises ValueError if it does not exist.
def get_company(db: Session, company_id: int):
    company = company_repository.get_company_by_id(db, company_id)

    if not company:
        raise ValueError("Company not found.")

    return company


# Returns all companies.
def get_companies(db: Session):
    return company_repository.get_all_companies(db)


# Updates only the fields sent in the request.
def update_company(db: Session, company_id: int, data: CompanyUpdate):
    company = company_repository.get_company_by_id(db, company_id)

    # The company must exist before it can be updated.
    if not company:
        raise ValueError("Company not found")

    # exclude_unset=True skips fields the client did not send.
    update_data = data.model_dump(exclude_unset=True)

    if "code" in update_data:
        # Remove extra spaces and convert to uppercase.
        new_code = update_data["code"].strip().upper()

        if not new_code:
            raise ValueError("Company code cannot be empty")

        existing_company = company_repository.get_company_by_code(db, new_code)

        # Allow the company to keep its own code, but not take another company's.
        if existing_company and existing_company.id != company_id:
            raise ValueError("Company code already exists")

        update_data["code"] = new_code

    if "name" in update_data:
        # Remove extra spaces from the name.
        update_data["name"] = update_data["name"].strip()

    return company_repository.update_company(db, company, update_data)