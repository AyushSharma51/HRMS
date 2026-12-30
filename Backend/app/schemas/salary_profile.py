
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator


# Reusable validation for monetary fields.
Money = Decimal

ZERO = Decimal("0.00")


class SalaryProfileBase(BaseModel):
    # Monthly earnings
    basic: Money = Field(default=ZERO, ge=0, max_digits=12, decimal_places=2)
    house_rent_allowance: Money = Field(
        default=ZERO, ge=0, max_digits=12, decimal_places=2
    )
    special_allowance: Money = Field(
        default=ZERO, ge=0, max_digits=12, decimal_places=2
    )

    # Employee deductions
    income_tax: Money = Field(default=ZERO, ge=0, max_digits=12, decimal_places=2)
    provident_fund: Money = Field(
        default=ZERO, ge=0, max_digits=12, decimal_places=2
    )
    employee_esi: Money = Field(default=ZERO, ge=0, max_digits=12, decimal_places=2)
    professional_tax: Money = Field(
        default=ZERO, ge=0, max_digits=12, decimal_places=2
    )
    other_deductions: Money = Field(
        default=ZERO, ge=0, max_digits=12, decimal_places=2
    )

    # Employer contributions
    employer_pf: Money = Field(default=ZERO, ge=0, max_digits=12, decimal_places=2)
    employer_esi: Money = Field(default=ZERO, ge=0, max_digits=12, decimal_places=2)


class SalaryProfileCreate(SalaryProfileBase):
    employee_id: int = Field(gt=0)

    effective_from: date
    effective_to: date | None = None

    @model_validator(mode="after")
    def validate_effective_dates(self):
        if (
            self.effective_to is not None
            and self.effective_to < self.effective_from
        ):
            raise ValueError(
                "Effective-to date cannot be before effective-from date."
            )

        return self


class SalaryProfileUpdate(BaseModel):
    # Only allow changes to salary components and validity end date.
    basic: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    house_rent_allowance: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    special_allowance: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )

    income_tax: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    provident_fund: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    employee_esi: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    professional_tax: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    other_deductions: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )

    employer_pf: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    employer_esi: Money | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )

    effective_to: date | None = None


class SalaryProfileResponse(SalaryProfileBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int

    effective_from: date
    effective_to: date | None

    created_at: datetime
    updated_at: datetime
