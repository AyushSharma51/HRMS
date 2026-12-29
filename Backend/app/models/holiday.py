# Holiday model: the holidays table.

# Allows type hints to be evaluated later.
from __future__ import annotations

# Date and time types.
from datetime import date, datetime, timezone

# Column types, constraints and indexes.
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    String,
    UniqueConstraint,
)
# Typed ORM column declarations.
from sqlalchemy.orm import Mapped, mapped_column

# Base class for all models.
from app.database import Base


# One holiday of one company.
class Holiday(Base):
    __tablename__ = "holidays"

    __table_args__ = (
        # A company can have only one holiday per date.
        UniqueConstraint("company_id", "holiday_date", name="uq_holiday_company_date"),
        # Speeds up queries by date.
        Index("ix_holidays_holiday_date", "holiday_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"), nullable=False)
    holiday_date: Mapped[date] = mapped_column(Date, nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Marks holidays that employees may choose whether to take.
    is_optional: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false", nullable=False
    )
    # Set automatically when the row is created, in UTC.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )