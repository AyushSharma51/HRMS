
from sqlalchemy.orm import Session

from app.repositories import company_repository, designation_repository
from app.schemas.designation import DesignationCreate, DesignationUpdate


def create_designation(db: Session, designation_data: DesignationCreate):
    # Verify that the selected company exists.
    company = company_repository.get_company_by_id(
        db, designation_data.company_id
    )

    if not company:
        raise ValueError("Company not found.")

    data = designation_data.model_dump()

    return designation_repository.create_designation(db, data)


def get_designation(db: Session, designation_id: int):
    designation = designation_repository.get_designation_by_id(
        db, designation_id
    )

    if not designation:
        raise ValueError("Designation not found.")

    return designation


def get_designations(db: Session, company_id: int | None = None):
    # Filter designations by company when company_id is provided.
    if company_id is not None:
        return designation_repository.get_designations_by_company(
            db, company_id
        )

    return designation_repository.get_all_designations(db)


def update_designation(
    db: Session,
    designation_id: int,
    designation_data: DesignationUpdate
):
    designation = get_designation(db, designation_id)

    update_data = designation_data.model_dump(exclude_unset=True)

    return designation_repository.update_designation(
        db, designation, update_data
    )
