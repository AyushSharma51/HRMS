from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.company import Company
    from app.models.employee import Employee


class Designation(Base):
    __tablename__ = "designations"

    __table_args__ = (
        UniqueConstraint(
            "company_id",
            "title",
            name="uq_designation_company_title",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    title: Mapped[str] = mapped_column(String(100), nullable=False)

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"),
        nullable=False,
    )

    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    company: Mapped["Company"] = relationship(
        "Company",
        back_populates="designations",
    )

    employees: Mapped[list["Employee"]] = relationship(
        "Employee",
        back_populates="designation",
    )
