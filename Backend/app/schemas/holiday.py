from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class HolidayCreate(BaseModel):
    holiday_date: date
    name: str = Field(min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=500)
    is_optional: bool = False


class HolidayUpdate(BaseModel):
    holiday_date: date | None = None
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=500)
    is_optional: bool | None = None


class HolidayResponse(BaseModel):
    id: int
    company_id: int
    holiday_date: date
    name: str
    description: str | None
    is_optional: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)