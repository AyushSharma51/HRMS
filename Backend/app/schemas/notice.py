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


class NoticeCategory(str, Enum):
    GENERAL = "general"
    POLICY = "policy"
    EVENT = "event"
    URGENT = "urgent"


class AudienceType(str, Enum):
    ALL = "all"
    INDIVIDUAL = "individual"


class NoticeCreate(BaseModel):
    model_config = ConfigDict(
        use_enum_values=True,
        validate_default=True,
    )

    title: str = Field(min_length=2, max_length=200)
    body: str = Field(min_length=1)
    category: NoticeCategory = NoticeCategory.GENERAL
    attachment_url: str | None = Field(
        default=None,
        max_length=500,
    )

    company_id: int
    audience_type: AudienceType = AudienceType.ALL
    employee_id: int | None = None

    scheduled_at: AwareDatetime | None = None
    is_important: bool = False
    is_pinned: bool = False

    @model_validator(mode="after")
    def check_audience(self):
        if (
            self.audience_type == "individual"
            and self.employee_id is None
        ):
            raise ValueError(
                "employee_id is required for an individual notice"
            )

        if (
            self.audience_type == "all"
            and self.employee_id is not None
        ):
            raise ValueError(
                "employee_id must be empty when audience_type is 'all'"
            )

        return self


class NoticeUpdate(BaseModel):
    model_config = ConfigDict(use_enum_values=True)

    title: str | None = Field(
        default=None,
        min_length=2,
        max_length=200,
    )
    body: str | None = Field(
        default=None,
        min_length=1,
    )
    category: NoticeCategory | None = None
    attachment_url: str | None = Field(
        default=None,
        max_length=500,
    )

    audience_type: AudienceType | None = None
    employee_id: int | None = None

    scheduled_at: AwareDatetime | None = None
    is_important: bool | None = None
    is_pinned: bool | None = None

    @field_validator(
        "title",
        "body",
        "category",
        "audience_type",
        "is_important",
        "is_pinned",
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

    model_config = ConfigDict(from_attributes=True)


class NoticeListResponse(BaseModel):
    items: list[NoticeResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_previous: bool
