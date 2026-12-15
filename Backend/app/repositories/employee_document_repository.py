from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import EmployeeDocument


def create_employee_document(
    db: Session,
    document_data: dict
) -> EmployeeDocument:
    # Create a document record containing the uploaded file's metadata.
    document = EmployeeDocument(**document_data)

    db.add(document)
    db.commit()
    db.refresh(document)

    return document


def get_document_by_id(
    db: Session,
    document_id: int
) -> EmployeeDocument | None:
    # Retrieve a document using its primary key.
    return db.get(EmployeeDocument, document_id)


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


def delete_employee_document(
    db: Session,
    document: EmployeeDocument
) -> None:
    # Remove the document metadata record from the database.
    db.delete(document)
    db.commit()
