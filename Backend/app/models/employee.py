from __future__ import annotations

from datetime import date, datetime, timezone
from typing import TYPE_CHECKING
from app.models.payroll import Payroll

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.company import Company
    from app.models.designation import Designation
    from app.models.user import User
    from app.models.attendance import AttendanceCorrection, AttendanceRecord


class Employee(Base):
    __tablename__ = "employees"

    # Primary identification    
    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    employee_code: Mapped[str] = mapped_column(
        String(30),
        unique=True,
        nullable=False,
    )

    # Personal information
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)


    # Employee photograph
    profile_photo_path: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )


    email: Mapped[str | None] = mapped_column(
        String(255),
        unique=True,
        nullable=True,
    )

    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)

    date_of_birth: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    gender: Mapped[str | None] = mapped_column(
        String(30),
        nullable=True,
    )

    # Address
    address: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)

    postal_code: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    # Employment information
    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"),
        nullable=False,
    )

    designation_id: Mapped[int | None] = mapped_column(
        ForeignKey("designations.id"),
        nullable=True,
    )

    joining_date: Mapped[date] = mapped_column(Date, nullable=False)

    employment_type: Mapped[str] = mapped_column(
        String(50),
        default="Full-time",
        nullable=False,
    )

    employment_status: Mapped[str] = mapped_column(
        String(30),
        default="Active",
        nullable=False,
    )

    reporting_manager_id: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"),
        nullable=True,
    )

    # Emergency contact
    emergency_contact_name: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True,
    )

    emergency_contact_phone: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    # Record timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    # Soft delete fields
    is_deleted: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="false",
        nullable=False,
    )

    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Relationships
    company: Mapped["Company"] = relationship(
        "Company",
        back_populates="employees",
    )

    designation: Mapped["Designation | None"] = relationship(
        "Designation",
        back_populates="employees",
    )

    reporting_manager: Mapped["Employee | None"] = relationship(
        "Employee",
        remote_side="Employee.id",
        back_populates="team_members",
    )

    team_members: Mapped[list["Employee"]] = relationship(
        "Employee",
        back_populates="reporting_manager",
    )

    payrolls: Mapped[list["Payroll"]] = relationship(
        "Payroll",
        back_populates="employee",
        cascade="all, delete-orphan",
    )

    attendance_records: Mapped[list["AttendanceRecord"]] = relationship(
        "AttendanceRecord",
        back_populates="employee",
        cascade="all, delete-orphan",
    )

    attendance_corrections: Mapped[list["AttendanceCorrection"]] = relationship(
        "AttendanceCorrection",
        back_populates="employee",
        cascade="all, delete-orphan",
    )



    user: Mapped["User | None"] = relationship(
        "User",
        back_populates="employee",
        uselist=False,
    )
    
    # Employment information
    grade_level: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True,
    )

    # Bank and tax information
    bank_name: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True,
    )

    account_number: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True,
    )

    pan_number: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )