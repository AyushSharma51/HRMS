
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field


# Common validation types
Money = Annotated[
    Decimal,
    Field(ge=0, max_digits=12, decimal_places=2),
]


# Admin / HR: Create payroll
class PayrollCreate(BaseModel):
    employee_id: int = Field(gt=0)

    # Pay period
    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2000)
    pay_date: date
    paid_days: int = Field(ge=0)
    lop_days: int = Field(default=0, ge=0)

    # Earnings
    basic: Money
    house_rent_allowance: Money
    special_allowance: Money

    # Employee deductions (manual entry)
    income_tax: Money = Decimal("0.00")
    provident_fund: Money = Decimal("0.00")
    employee_esi: Money = Decimal("0.00")
    professional_tax: Money = Decimal("0.00")
    other_deductions: Money = Decimal("0.00")

    # Reimbursements
    reimbursements: Money = Decimal("0.00")

    # Employer contributions (manual entry)
    employer_pf: Money = Decimal("0.00")
    employer_esi: Money = Decimal("0.00")


# Admin / HR: Update payroll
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


# Shared payroll response
class PayrollResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int

    # Employee and company details
    company_name: str
    company_address: str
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

    # Employer contributions
    employer_pf: Decimal
    employer_esi: Decimal

    # Payment summary
    total_net_pay: Decimal
    reimbursements: Decimal
    total_net_payable: Decimal
    amount_in_words: str

    created_at: datetime
    updated_at: datetime


# Employee: Own payslip response
class EmployeePayrollResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int

    # Payslip identity
    employee_name: str
    employee_code: str
    designation: str
    grade_level: str
    location: str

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

    # Employer contributions
    employer_pf: Decimal
    employer_esi: Decimal

    # Payment summary
    total_net_pay: Decimal
    reimbursements: Decimal
    total_net_payable: Decimal
    amount_in_words: str
