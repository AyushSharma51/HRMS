# Designation service: business rules for creating, reading and updating designations.

# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Data access layer for company and designation queries.
from app.repositories import company_repository, designation_repository
# Request schemas for creating and updating a designation.
from app.schemas.designation import DesignationCreate, DesignationUpdate


# Creates a designation under an existing company.
def create_designation(db: Session, designation_data: DesignationCreate):
    # Verify that the selected company exists.
    company = company_repository.get_company_by_id(
        db, designation_data.company_id
    )

    if not company:
        raise ValueError("Company not found.")

    # Convert the schema to a dictionary for the repository.
    data = designation_data.model_dump()

    return designation_repository.create_designation(db, data)


# Returns one designation by ID. Raises ValueError if it does not exist.
def get_designation(db: Session, designation_id: int):
    designation = designation_repository.get_designation_by_id(
        db, designation_id
    )

    if not designation:
        raise ValueError("Designation not found.")

    return designation


# Returns designations, for one company or for all companies.
def get_designations(db: Session, company_id: int | None = None):
    # Filter designations by company when company_id is provided.
    if company_id is not None:
        return designation_repository.get_designations_by_company(
            db, company_id
        )

    return designation_repository.get_all_designations(db)


# Updates only the fields sent in the request.
def update_designation(
    db: Session,
    designation_id: int,
    designation_data: DesignationUpdate
):
    # Reuse get_designation so a missing ID raises the same error.
    designation = get_designation(db, designation_id)

    # exclude_unset=True skips fields the client did not send.
    update_data = designation_data.model_dump(exclude_unset=True)

    return designation_repository.update_designation(
        db, designation, update_data
    )