from datetime import datetime
from enum import Enum

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


# Allowed notice categories
class NoticeCategory(str, Enum):
    GENERAL = "general"
    POLICY = "policy"
    EVENT = "event"
    URGENT = "urgent"


# Who can see the notice
class AudienceType(str, Enum):
    ALL = "all"
    INDIVIDUAL = "individual"


class NoticeCreate(BaseModel):
    # Store enum fields as plain strings, matching the DB columns
    model_config = ConfigDict(use_enum_values=True, validate_default=True)

    title: str = Field(min_length=2, max_length=200)
    body: str = Field(min_length=1)
    category: NoticeCategory = NoticeCategory.GENERAL
    attachment_url: str | None = Field(default=None, max_length=500)

    company_id: int
    audience_type: AudienceType = AudienceType.ALL
    employee_id: int | None = None

    # Must include a timezone, e.g. 2026-12-17T10:00:00+05:30
    scheduled_at: AwareDatetime | None = None
    is_important: bool = False
    is_pinned: bool = False

    # employee_id must be present for individual notices and absent otherwise
    @model_validator(mode="after")
    def check_audience(self):
        if self.audience_type == "individual" and self.employee_id is None:
            raise ValueError("employee_id is required for an individual notice")
        if self.audience_type == "all" and self.employee_id is not None:
            raise ValueError("employee_id must be empty when audience_type is 'all'")
        return self


class NoticeUpdate(BaseModel):
    # All fields optional for PATCH; the service checks the merged audience
    model_config = ConfigDict(use_enum_values=True)

    title: str | None = Field(default=None, min_length=2, max_length=200)
    body: str | None = Field(default=None, min_length=1)
    category: NoticeCategory | None = None
    attachment_url: str | None = Field(default=None, max_length=500)

    audience_type: AudienceType | None = None
    employee_id: int | None = None

    scheduled_at: AwareDatetime | None = None
    is_important: bool | None = None
    is_pinned: bool | None = None

    # These fields may be omitted, but cannot be explicitly set to null
    @field_validator(
        "title", "body", "category", "audience_type", "is_important", "is_pinned"
    )
    @classmethod
    def reject_null(cls, value):
        if value is None:
            raise ValueError("this field cannot be null")
        return value


class NoticeResponse(BaseModel):
    id: int
    title: str
    body: str
    category: str
    attachment_url: str | None

    company_id: int
    audience_type: str
    employee_id: int | None

    scheduled_at: datetime | None
    is_important: bool
    is_pinned: bool

    created_by: int | None
    created_at: datetime
    updated_at: datetime

    # Allows building the response directly from the SQLAlchemy object
    model_config = ConfigDict(from_attributes=True)