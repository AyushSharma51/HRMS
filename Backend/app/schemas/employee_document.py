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

class FullAndFinalPayload(BaseModel):
    # Optional overrides (auto-filled from DB when empty)
    employee_name: str | None = Field(default=None, max_length=255)
    employee_code: str | None = Field(default=None, max_length=50)
    designation: str | None = Field(default=None, max_length=150)
    department: str | None = Field(default=None, max_length=150)
    company_name: str | None = Field(default=None, max_length=255)

    # Required admin-provided fields
    ref_no: str = Field(min_length=1, max_length=100)
    letter_date: str = Field(min_length=1, max_length=50)
    last_working_day: str = Field(min_length=1, max_length=50)
    amount_in_words: str = Field(min_length=1, max_length=300)
    net_amount: str = Field(min_length=1, max_length=50)

    # Editable fields with safe defaults
    payment_mode: str = Field(default="NEFT / IMPS / RTGS", max_length=100)
    payment_timeline: str = Field(default="Within working 45 Days", max_length=100)
    
class AssetItemPayload(BaseModel):
    item_description: str = Field(min_length=1, max_length=200)
    quantity: str = Field(default="1", max_length=50)
    condition_at_return: str = Field(default="Good", max_length=100)
    remarks: str | None = Field(default="", max_length=200)


class AssetsSubmitLetterPayload(BaseModel):
    # Optional overrides (auto-filled from DB when empty)
    employee_name: str | None = Field(default=None, max_length=255)
    employee_code: str | None = Field(default=None, max_length=50)
    designation: str | None = Field(default=None, max_length=150)
    department: str | None = Field(default=None, max_length=150)

    # Required admin-provided fields
    letter_date: str = Field(min_length=1, max_length=50)
    last_working_day: str = Field(min_length=1, max_length=50)
    items: list[AssetItemPayload] = Field(min_length=1)

    # Optional footer/signature fields
    received_by_name: str | None = Field(default="", max_length=255)
    received_by_date: str | None = Field(default="", max_length=50)
    employee_signature_date: str | None = Field(default="", max_length=50)