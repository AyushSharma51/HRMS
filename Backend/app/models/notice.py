from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

# Imported only for type hints, which avoids circular imports
if TYPE_CHECKING:
    from app.models.company import Company
    from app.models.employee import Employee


class Notice(Base):
    __tablename__ = "notices"

    # Primary key
    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    # Notice content
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(30), default="general", nullable=False)
    attachment_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # The company this notice belongs to
    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"), nullable=False, index=True
    )

    # "all" = everyone in the company, "individual" = only employee_id
    audience_type: Mapped[str] = mapped_column(String(20), default="all", nullable=False)
    employee_id: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"), nullable=True, index=True
    )

    # Empty scheduled_at means the notice is published immediately
    scheduled_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Display flags
    is_important: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Soft delete: the row stays in the DB but is hidden
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Author; nullable until JWT auth provides the logged-in user
    created_by: Mapped[int | None] = mapped_column(
        ForeignKey("employees.id"), nullable=True
    )

    # Record timestamps, stored in UTC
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

    # One-way relationships, so Company and Employee files need no edits.
    # foreign_keys is required because two columns point at employees.
    company: Mapped["Company"] = relationship("Company")
    employee: Mapped["Employee | None"] = relationship(
        "Employee", foreign_keys=[employee_id]
    )
    author: Mapped["Employee | None"] = relationship(
        "Employee", foreign_keys=[created_by]
    )