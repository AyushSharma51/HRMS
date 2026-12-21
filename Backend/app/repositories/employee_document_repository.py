from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import EmployeeDocument


async def create_employee_document(
    db: AsyncSession,
    document_data: dict
) -> EmployeeDocument:
    # Create a document record containing the uploaded file's metadata.
    document = EmployeeDocument(**document_data)

    db.add(document)
    await db.commit()
    await db.refresh(document)

    return document


async def get_document_by_id(
    db: AsyncSession,
    document_id: int
) -> EmployeeDocument | None:
    # Retrieve a document using its primary key.
    return await db.get(EmployeeDocument, document_id)


async def get_documents_by_employee(
    db: AsyncSession,
    employee_id: int
) -> list[EmployeeDocument]:
    # Retrieve all documents belonging to a particular employee.
    statement = (
        select(EmployeeDocument)
        .where(EmployeeDocument.employee_id == employee_id)
        .order_by(EmployeeDocument.uploaded_at.desc())
    )

    result = await db.scalars(statement)
    return list(result.all())


async def delete_employee_document(
    db: AsyncSession,
    document: EmployeeDocument
) -> None:
    # Remove the document metadata record from the database.
    await db.delete(document)
    await db.commit()