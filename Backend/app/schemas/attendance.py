
from datetime import date, datetime
from typing import Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
    model_validator,
)


class AttendanceCreate(BaseModel):
    employee_id: int
    work_date: date
    check_in_at: AwareDatetime | None = None
    check_out_at: AwareDatetime | None = None
    status: str = Field(default="present", max_length=20)
    work_mode: str = Field(default="office", max_length=20)
    remarks: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def check_time_order(self):
        if (
            self.check_in_at
            and self.check_out_at
            and self.check_out_at < self.check_in_at
        ):
            raise ValueError("check_out_at must be after check_in_at")
        return self


class AttendanceUpdate(BaseModel):
    check_in_at: AwareDatetime | None = None
    check_out_at: AwareDatetime | None = None
    status: str | None = Field(default=None, max_length=20)
    work_mode: str | None = Field(default=None, max_length=20)
    total_minutes: int | None = Field(default=None, ge=0)
    overtime_minutes: int | None = Field(default=None, ge=0)
    remarks: str | None = Field(default=None, max_length=500)


class EmployeeBrief(BaseModel):
    id: int
    employee_code: str
    first_name: str
    last_name: str
    employment_type: str

    model_config = ConfigDict(from_attributes=True)


class AttendanceResponse(BaseModel):
    id: int
    employee_id: int
    work_date: date
    check_in_at: datetime | None
    check_out_at: datetime | None
    status: str
    work_mode: str
    total_minutes: int | None
    overtime_minutes: int
    source: str
    remarks: str | None
    created_at: datetime
    updated_at: datetime
    employee: EmployeeBrief | None = None

    @computed_field
    @property
    def total_hours(self) -> float:
        return round((self.total_minutes or 0) / 60, 2)

    model_config = ConfigDict(from_attributes=True)


class CorrectionCreate(BaseModel):
    work_date: date
    requested_check_in_at: AwareDatetime | None = None
    requested_check_out_at: AwareDatetime | None = None
    reason: str = Field(min_length=1, max_length=500)

    @model_validator(mode="after")
    def require_one_time(self):
        if (
            self.requested_check_in_at is None
            and self.requested_check_out_at is None
        ):
            raise ValueError(
                "request at least one of check-in or check-out time"
            )
        return self


class CorrectionDecision(BaseModel):
    status: Literal["approved", "rejected"]
    review_note: str | None = Field(default=None, max_length=500)


class CorrectionResponse(BaseModel):
    id: int
    employee_id: int
    attendance_id: int | None
    work_date: date
    requested_check_in_at: datetime | None
    requested_check_out_at: datetime | None
    reason: str
    status: str
    reviewed_by_id: int | None
    reviewed_at: datetime | None
    review_note: str | None
    created_at: datetime
    updated_at: datetime

    # Employee details for HR/Admin correction review.
    employee: EmployeeBrief | None = None

    model_config = ConfigDict(from_attributes=True)


class AttendanceSummary(BaseModel):
    present_days: int = 0
    late_days: int = 0
    absent_days: int = 0
    on_leave_days: int = 0
    total_minutes: int = 0
    overtime_minutes: int = 0
    attendance_percent: float = 0


class AttendanceDashboard(BaseModel):
    date: date
    total_employees: int = 0
    present: int = 0
    late: int = 0
    absent: int = 0
    on_leave: int = 0
    not_checked_in: int = 0
    average_minutes: float = 0


class AttendanceList(BaseModel):
    items: list[AttendanceResponse]
    total: int
    offset: int
    limit: int
    pages: int = 0
