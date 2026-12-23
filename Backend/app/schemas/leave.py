from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.leave_policy import MAX_DAYS_PER_REQUEST, LeaveType


class LeaveCreate(BaseModel):
    leave_type: LeaveType
    from_date: date
    to_date: date
    reason: str = Field(min_length=5, max_length=500)

    @model_validator(mode="after")
    def check_date_range(self):
        if self.to_date < self.from_date:
            raise ValueError("to_date cannot be earlier than from_date")

        total_days = (self.to_date - self.from_date).days + 1

        if total_days > MAX_DAYS_PER_REQUEST:
            raise ValueError(
                f"A leave application can cover at most {MAX_DAYS_PER_REQUEST} days"
            )

        return self


class LeaveReview(BaseModel):
    status: Literal["approved", "rejected"]
    review_note: str | None = Field(default=None, max_length=500)


class LeaveEmployeeBrief(BaseModel):
    id: int
    employee_code: str
    first_name: str
    last_name: str

    model_config = ConfigDict(from_attributes=True)


class LeaveResponse(BaseModel):
    id: int
    employee_id: int
    leave_type: str
    from_date: date
    to_date: date
    total_days: int
    reason: str
    status: str
    reviewed_by_id: int | None
    reviewed_at: datetime | None
    review_note: str | None
    created_at: datetime
    updated_at: datetime
    employee: LeaveEmployeeBrief | None = None

    model_config = ConfigDict(from_attributes=True)


class LeaveListResponse(BaseModel):
    items: list[LeaveResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class LeaveBalanceItem(BaseModel):
    leave_type: str
    allowance: int
    used: int
    remaining: int