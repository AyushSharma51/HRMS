
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field


Money = Annotated[
    Decimal,
    Field(ge=0, max_digits=12, decimal_places=2),
]


PayrollStatus = Literal["draft", "approved", "paid"]


class PayrollCreate(BaseModel):
    employee_id: int = Field(gt=0)

    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2000)

    pay_date: date
    paid_days: int = Field(ge=0)
    lop_days: int = Field(default=0, ge=0)

    # Reimbursements
    reimbursements: Money = Decimal("0.00")


class PayrollUpdate(BaseModel):
    pay_date: date | None = None
    paid_days: int | None = Field(default=None, ge=0)
    lop_days: int | None = Field(default=None, ge=0)

    # Earnings
    basic: Money | None = None
    house_rent_allowance: Money | None = None
    special_allowance: Money | None = None

    # Employee deductions
    income_tax: Money | None = None
    provident_fund: Money | None = None
    employee_esi: Money | None = None
    professional_tax: Money | None = None
    other_deductions: Money | None = None

    # Reimbursements
    reimbursements: Money | None = None

    # Employer contributions
    employer_pf: Money | None = None
    employer_esi: Money | None = None


class PayrollResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int
    salary_profile_id: int | None
    status: PayrollStatus

    # Company snapshot
    company_name: str
    company_address: str

    # Employee snapshot
    employee_name: str
    employee_code: str
    designation: str
    grade_level: str
    location: str

    # Pay period
    month: int
    year: int
    pay_date: date
    paid_days: int
    lop_days: int

    # Bank and tax details
    bank_name: str
    account_number: str
    pan_number: str

    # Earnings
    basic: Decimal
    house_rent_allowance: Decimal
    special_allowance: Decimal
    gross_earnings: Decimal

    # Employee deductions
    income_tax: Decimal
    provident_fund: Decimal
    employee_esi: Decimal
    professional_tax: Decimal
    other_deductions: Decimal
    total_deductions: Decimal

    # Net salary
    total_net_pay: Decimal
    reimbursements: Decimal
    total_net_payable: Decimal
    amount_in_words: str

    # Employer contributions
    employer_pf: Decimal
    employer_esi: Decimal

    created_at: datetime
    updated_at: datetime


class EmployeePayrollResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: PayrollStatus

    # Employee details
    employee_name: str
    employee_code: str
    designation: str
    grade_level: str
    location: str

    # Company details
    company_name: str
    company_address: str

    # Pay period
    month: int
    year: int
    pay_date: date
    paid_days: int
    lop_days: int

    # Earnings
    basic: Decimal
    house_rent_allowance: Decimal
    special_allowance: Decimal
    gross_earnings: Decimal

    # Employee deductions
    income_tax: Decimal
    provident_fund: Decimal
    employee_esi: Decimal
    professional_tax: Decimal
    other_deductions: Decimal
    total_deductions: Decimal

    # Net salary
    total_net_pay: Decimal
    reimbursements: Decimal
    total_net_payable: Decimal
    amount_in_words: str

    # Employer contributions
    employer_pf: Decimal
    employer_esi: Decimal


class PayrollListResponse(BaseModel):
    items: list[PayrollResponse | EmployeePayrollResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_previous: bool
# -----------------------------
# Bulk Payroll Generation
# -----------------------------

class PayrollBulkGenerateRequest(BaseModel):
    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2000)
    pay_date: date


class PayrollBulkGenerateResult(BaseModel):
    employee_id: int
    employee_code: str | None = None
    employee_name: str
    status: Literal["created", "skipped", "failed"]
    message: str


class PayrollBulkGenerateResponse(BaseModel):
    total_eligible: int
    created: int
    skipped: int
    failed: int
    results: list[PayrollBulkGenerateResult]