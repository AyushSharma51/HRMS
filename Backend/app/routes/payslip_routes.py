
# Payslip routes: download generated payslip PDFs.

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
from app.core.access_control import check_employee_access
from app.database import get_db
from app.models.employee import Employee
from app.models.payroll import Payroll
from app.utils.payslip_generator import generate_payslip_pdf


router = APIRouter(
    tags=["Payslip"],
)


def validate_payroll_period(year: int, month: int):
    """Validate the requested payroll year and month."""

    if month < 1 or month > 12:
        raise HTTPException(
            status_code=422,
            detail="Month must be between 1 and 12.",
        )

    if year < 2000:
        raise HTTPException(
            status_code=422,
            detail="Invalid payroll year.",
        )


def create_pdf_response(
    pdf_bytes: bytes,
    filename: str,
) -> Response:
    """Return the generated PDF as a private file download."""

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{filename}"'
            ),
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


async def get_payroll_for_period(
    db: AsyncSession,
    employee_id: int,
    year: int,
    month: int,
    allow_draft: bool = False,
) -> Payroll:
    """Find a payroll record for an employee and period."""

    result = await db.execute(
        select(Payroll).where(
            Payroll.employee_id == employee_id,
            Payroll.year == year,
            Payroll.month == month,
        )
    )

    payroll = result.scalar_one_or_none()

    if payroll is None:
        raise HTTPException(
            status_code=404,
            detail="Payslip not available for this period.",
        )

    # Official payslips are available only after approval or payment.
    allowed_statuses = {"approved", "paid"}

    # Admin/HR may also download draft previews.
    if allow_draft:
        allowed_statuses.add("draft")

    if payroll.status not in allowed_statuses:
        raise HTTPException(
            status_code=404,
            detail="Payslip is not available for this payroll period.",
        )

    return payroll


def generate_pdf(
    payroll: Payroll,
    joining_date=None,
    is_draft_preview: bool = False,
) -> bytes:
    """Generate a payslip PDF."""

    try:
        return generate_payslip_pdf(
            payroll=payroll,
            joining_date=joining_date,
            is_draft_preview=is_draft_preview,
        )

    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail=(
                "Payslip template or font is not configured "
                "on the server."
            ),
        )

    except Exception:
        # Do not expose internal PDF generation errors.
        raise HTTPException(
            status_code=500,
            detail="Unable to generate payslip. Please try again later.",
        )


# ---------------------------------------------------------
# Employee: download their own payslip
# GET /api/payslip/{year}/{month}
# ---------------------------------------------------------

@router.get(
    "/payslip/{year}/{month}",
    response_class=Response,
    summary="Download own payslip",
)
async def download_payslip(
    year: int,
    month: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    if not user.employee_id:
        raise HTTPException(
            status_code=403,
            detail="Your account is not linked to an employee.",
        )

    validate_payroll_period(year, month)

    employee_result = await db.execute(
        select(Employee).where(
            Employee.id == user.employee_id,
            Employee.is_deleted.is_(False),
        )
    )

    employee = employee_result.scalar_one_or_none()

    if employee is None:
        raise HTTPException(
            status_code=404,
            detail="Employee record not found.",
        )

    # Employees cannot download draft payslips.
    payroll = await get_payroll_for_period(
        db=db,
        employee_id=employee.id,
        year=year,
        month=month,
    )

    pdf_bytes = generate_pdf(
        payroll=payroll,
        joining_date=employee.joining_date,
    )

    filename = f"payslip-{year}-{month:02d}.pdf"

    return create_pdf_response(
        pdf_bytes=pdf_bytes,
        filename=filename,
    )


# ---------------------------------------------------------
# Admin/HR: download a selected employee's payslip
# GET /api/payslip/employee/{employee_id}/{year}/{month}
# ---------------------------------------------------------

@router.get(
    "/payslip/employee/{employee_id}/{year}/{month}",
    response_class=Response,
    summary="Download employee payslip",
    description=(
        "Admin can download payslips across companies. "
        "HR can download payslips only for employees in their company. "
        "Draft payrolls are downloaded as clearly marked previews."
    ),
)
async def download_employee_payslip(
    employee_id: int,
    year: int,
    month: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(require_roles(Role.ADMIN, Role.HR)),
):
    validate_payroll_period(year, month)

    # Verify Admin/HR access to the selected employee.
    employee = await check_employee_access(
        db=db,
        current_user=user,
        employee_id=employee_id,
    )

    # Admin/HR can download draft, approved and paid payrolls.
    payroll = await get_payroll_for_period(
        db=db,
        employee_id=employee.id,
        year=year,
        month=month,
        allow_draft=True,
    )

    is_draft_preview = payroll.status == "draft"

    pdf_bytes = generate_pdf(
        payroll=payroll,
        joining_date=employee.joining_date,
        is_draft_preview=is_draft_preview,
    )

    # Prefix draft preview filenames so they are not confused
    # with official payslips.
    draft_prefix = "DRAFT-" if is_draft_preview else ""

    filename = (
        f"payslip-{draft_prefix}{employee.employee_code}-"
        f"{year}-{month:02d}.pdf"
    )

    return create_pdf_response(
        pdf_bytes=pdf_bytes,
        filename=filename,
    )
