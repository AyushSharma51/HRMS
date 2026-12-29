# Attendance models: database tables for daily records and correction requests.

# Allows type hints to refer to classes defined later.
from __future__ import annotations

# Date types, column types, constraints and ORM tools.
from datetime import date, datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

# Base class for all models.
from app.database import Base

# Imported only for type checking, which avoids circular imports.
if TYPE_CHECKING:
    from app.models.employee import Employee
    from app.models.user import User


# One employee's attendance for one day.
class AttendanceRecord(Base):
    __tablename__ = "attendance_records"

    __table_args__ = (
        # Only one record per employee per date.
        UniqueConstraint("employee_id", "work_date", name="uq_attendance_employee_day"),
        # Check-out cannot be earlier than check-in.
        CheckConstraint(
            "check_out_at IS NULL OR check_in_at IS NULL OR check_out_at >= check_in_at",
            name="ck_attendance_time_order",
        ),
        # Speeds up queries by date.
        Index("ix_attendance_work_date", "work_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), nullable=False)
    work_date: Mapped[date] = mapped_column(Date, nullable=False)
    # Times are stored with timezone information.
    check_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    check_out_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="present", nullable=False)
    work_mode: Mapped[str] = mapped_column(String(20), default="office", nullable=False)
    total_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    overtime_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    source: Mapped[str] = mapped_column(String(20), default="web", nullable=False)
    remarks: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Set automatically when the row is created.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    # Updated automatically whenever the row changes.
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc))
      

    # Related employee and correction requests.
    employee: Mapped["Employee"] = relationship("Employee", back_populates="attendance_records")
    corrections: Mapped[list["AttendanceCorrection"]] = relationship(
        "AttendanceCorrection", back_populates="attendance", cascade="all, delete-orphan"
    )


# An employee's request to fix attendance for one date.
class AttendanceCorrection(Base):
    __tablename__ = "attendance_corrections"

    __table_args__ = (
        # Indexes for filtering by status, and by employee and date.
        Index("ix_attendance_corrections_status", "status"),
        Index("ix_attendance_corrections_employee_date", "employee_id", "work_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), nullable=False)
    # Empty when no attendance record existed for that date.
    attendance_id: Mapped[int | None] = mapped_column(ForeignKey("attendance_records.id"), nullable=True)
    work_date: Mapped[date] = mapped_column(Date, nullable=False)
    reason: Mapped[str] = mapped_column(String(500), nullable=False)
    requested_check_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    requested_check_out_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Starts as pending until reviewed.
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    # Who reviewed the request, when, and their note.
    reviewed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    review_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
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

    # Related employee, attendance record and reviewer.
    employee: Mapped["Employee"] = relationship("Employee", back_populates="attendance_corrections")
    attendance: Mapped["AttendanceRecord | None"] = relationship("AttendanceRecord", back_populates="corrections")
    reviewed_by: Mapped["User | None"] = relationship("User")