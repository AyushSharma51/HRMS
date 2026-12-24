# Employee document repository: database queries for employee document records.

# select builds SQL SELECT statements.
from sqlalchemy import select
# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Employee document database model.
from app.models import EmployeeDocument


# Saves a new document record and returns it.
def create_employee_document(
    db: Session,
    document_data: dict
) -> EmployeeDocument:
    # Create a document record containing the uploaded file's metadata.
    document = EmployeeDocument(**document_data)

    db.add(document)
    db.commit()
    # Reload to get database-generated values such as the ID.
    db.refresh(document)

    return document


# Returns the document with this ID, or None if not found.
def get_document_by_id(
    db: Session,
    document_id: int
) -> EmployeeDocument | None:
    # Retrieve a document using its primary key.
    return db.get(EmployeeDocument, document_id)


# Returns one employee's documents, newest first.
def get_documents_by_employee(
    db: Session,
    employee_id: int
) -> list[EmployeeDocument]:
    # Retrieve all documents belonging to a particular employee.
    statement = (
        select(EmployeeDocument)
        .where(EmployeeDocument.employee_id == employee_id)
        .order_by(EmployeeDocument.uploaded_at.desc())
    )

    return list(db.scalars(statement).all())


# Permanently deletes a document record (not a soft delete).
def delete_employee_document(
    db: Session,
    document: EmployeeDocument
) -> None:
    # Remove the document metadata record from the database.
    db.delete(document)
    db.commit()