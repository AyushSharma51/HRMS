
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class PayrollBase(BaseModel):
    employee_id: int
    basic_salary: float = Field(gt=0)

    pf: Optional[float] = Field(default=0, ge=0)
    esi: Optional[float] = Field(default=0, ge=0)

    gross_salary: Optional[float] = None
    net_salary: Optional[float] = None

    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2000)


class PayrollCreate(PayrollBase):
    pass


class PayrollResponse(PayrollBase):
    id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
