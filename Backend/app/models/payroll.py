
from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.employee import Employee
    from app.models.salary_profile import SalaryProfile


class Payroll(Base):
    __tablename__ = "payroll"

    __table_args__ = (
        UniqueConstraint(
            "employee_id",
            "month",
            "year",
            name="uq_payroll_employee_month_year",
        ),
        CheckConstraint(
            "month BETWEEN 1 AND 12",
            name="ck_payroll_month",
        ),
        CheckConstraint(
            "year >= 2000",
            name="ck_payroll_year",
        ),
        CheckConstraint(
            "paid_days >= 0 AND lop_days >= 0",
            name="ck_payroll_days",
        ),
        CheckConstraint(
            "status IN ('draft', 'approved', 'paid')",
            name="ck_payroll_status",
        ),
        CheckConstraint(
            """
            basic >= 0
            AND house_rent_allowance >= 0
            AND special_allowance >= 0
            AND income_tax >= 0
            AND provident_fund >= 0
            AND employee_esi >= 0
            AND professional_tax >= 0
            AND other_deductions >= 0
            AND employer_pf >= 0
            AND employer_esi >= 0
            AND reimbursements >= 0
            """,
            name="ck_payroll_non_negative_amounts",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    # Employee and salary profile reference
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id"),
        nullable=False,
        index=True,
    )

    salary_profile_id: Mapped[int | None] = mapped_column(
        ForeignKey("salary_profiles.id"),
        nullable=True,
        index=True,
    )

    salary_profile: Mapped["SalaryProfile | None"] = relationship(
        "SalaryProfile",
    )

    # Payroll status
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="draft",
        server_default="draft",
    )

    # Employee and company details
    company_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    company_address: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    employee_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    employee_code: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )
    designation: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )
    grade_level: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )
    location: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    # Pay period details
    month: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    year: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    pay_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )
    paid_days: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )
    lop_days: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )

    # Employee bank and tax details
    bank_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )
    account_number: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )
    pan_number: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    # Earnings
    basic: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    house_rent_allowance: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    special_allowance: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    gross_earnings: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )

    # Employee deductions
    income_tax: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    provident_fund: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    employee_esi: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    professional_tax: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    other_deductions: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    total_deductions: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )

    # Employer contributions
    employer_pf: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )
    employer_esi: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )

    # Net salary and reimbursements
    total_net_pay: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )

    reimbursements: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )

    total_net_payable: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
    )

    amount_in_words: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
        default="Zero Rupees Only",
    )

    # Record timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    employee: Mapped["Employee"] = relationship(
        "Employee",
        back_populates="payrolls",
    )
