# Designation repository: database queries for the Designation model.

# select builds SQL SELECT statements.
from sqlalchemy import select
# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Designation database model.
from app.models import Designation


# Inserts a new designation and returns the saved record.
def create_designation(
    db: Session,
    designation_data: dict
) -> Designation:
    # Create a designation object using the provided data.
    designation = Designation(**designation_data)

    db.add(designation)
    db.commit()
    # Reload to get database-generated values such as the ID.
    db.refresh(designation)

    return designation


# Returns the designation with this ID, or None if not found.
def get_designation_by_id(
    db: Session,
    designation_id: int
) -> Designation | None:
    # Retrieve a designation using its primary key.
    return db.get(Designation, designation_id)


# Returns one company's designations, sorted by title.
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


# Returns every designation, sorted by title.
def get_all_designations(db: Session) -> list[Designation]:
    # Retrieve all designations across both companies.
    statement = select(Designation).order_by(Designation.title)

    return list(db.scalars(statement).all())


# Updates an existing designation with the given fields.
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