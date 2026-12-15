from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class EmployeeDocumentCreate(BaseModel):
    document_type: str = Field(min_length=2, max_length=100)


class EmployeeDocumentResponse(BaseModel):
    id: int
    employee_id: int
    document_type: str
    original_filename: str
    storage_path: str
    mime_type: str | None
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)
