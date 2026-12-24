from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field

class EmployeeCreate(BaseModel):
    first_name: str = Field(min_length=2, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)

    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=20)

    date_of_birth: date | None = None
    gender: str | None = Field(default=None, max_length=30)

    address: str | None = Field(default=None, max_length=500)
    city: str | None = Field(default=None, max_length=100)
    state: str | None = Field(default=None, max_length=100)
    postal_code: str | None = Field(default=None, max_length=20)

    company_id: int = Field(gt=0)
    designation_id: int | None = Field(default=None, gt=0)

    joining_date: date
    employment_type: str = Field(default="Full-time", max_length=50)
    employment_status: str = Field(default="Active", max_length=30)

    reporting_manager_id: int | None = Field(default=None, gt=0)

    emergency_contact_name: str | None = Field(default=None, max_length=150)
    emergency_contact_phone: str | None = Field(default=None, max_length=20)


class EmployeeUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=2, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)

    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=20)

    date_of_birth: date | None = None
    gender: str | None = Field(default=None, max_length=30)

    address: str | None = Field(default=None, max_length=500)
    city: str | None = Field(default=None, max_length=100)
    state: str | None = Field(default=None, max_length=100)
    postal_code: str | None = Field(default=None, max_length=20)

    company_id: int | None = Field(default=None, gt=0)
    designation_id: int | None = Field(default=None, gt=0)

    joining_date: date | None = None
    employment_type: str | None = Field(default=None, max_length=50)
    employment_status: str | None = Field(default=None, max_length=30)

    reporting_manager_id: int | None = Field(default=None, gt=0)

    emergency_contact_name: str | None = Field(default=None, max_length=150)
    emergency_contact_phone: str | None = Field(default=None, max_length=20)


class EmployeeResponse(BaseModel):
    id: int
    employee_code: str

    first_name: str
    last_name: str

    email: str | None
    phone: str | None

    date_of_birth: date | None
    gender: str | None

    address: str | None
    city: str | None
    state: str | None
    postal_code: str | None

    company_id: int
    designation_id: int | None

    joining_date: date
    employment_type: str
    employment_status: str

    reporting_manager_id: int | None

    emergency_contact_name: str | None
    emergency_contact_phone: str | None

    profile_photo_path: str | None = None

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EmployeeListResponse(BaseModel):
    items: list[EmployeeResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_previous: bool
