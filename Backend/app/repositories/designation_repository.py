from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Designation


def create_designation(
    db: Session,
    designation_data: dict
) -> Designation:
    # Create a designation object using the provided data.
    designation = Designation(**designation_data)

    db.add(designation)
    db.commit()
    db.refresh(designation)

    return designation


def get_designation_by_id(
    db: Session,
    designation_id: int
) -> Designation | None:
    # Retrieve a designation using its primary key.
    return db.get(Designation, designation_id)


def get_designations_by_company(
    db: Session,
    company_id: int
) -> list[Designation]:
    # Retrieve all designations belonging to a particular company.
    statement = (
        select(Designation)
        .where(Designation.company_id == company_id)
        .order_by(Designation.title)
    )

    return list(db.scalars(statement).all())


def get_all_designations(db: Session) -> list[Designation]:
    # Retrieve all designations across both companies.
    statement = select(Designation).order_by(Designation.title)

    return list(db.scalars(statement).all())


def update_designation(
    db: Session,
    designation: Designation,
    update_data: dict
) -> Designation:
    # Apply only the fields supplied for updating.
    for field, value in update_data.items():
        setattr(designation, field, value)

    db.commit()
    db.refresh(designation)

    return designation
