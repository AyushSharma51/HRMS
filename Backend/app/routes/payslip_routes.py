
# Payslip routes: download original generated payslip PDFs.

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
):
    """Return the generated PDF as a private file download."""

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


async def get_payroll_for_period(
    db: AsyncSession,
    employee_id: int,
    year: int,
    month: int,
):
    """Find a payroll record for an employee and payroll period."""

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

    return payroll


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

    payroll = await get_payroll_for_period(
        db=db,
        employee_id=user.employee_id,
        year=year,
        month=month,
    )

    employee_result = await db.execute(
        select(Employee.joining_date).where(
            Employee.id == user.employee_id,
            Employee.is_deleted.is_(False),
        )
    )

    joining_date = employee_result.scalar_one_or_none()

    try:
        pdf_bytes = generate_payslip_pdf(
            payroll=payroll,
            joining_date=joining_date,
        )
    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail="Payslip template is not configured on the server.",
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
        "HR can download payslips only for employees in their company."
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

    # Check whether the Admin/HR is allowed to access this employee.
    employee = await check_employee_access(
        db=db,
        current_user=user,
        employee_id=employee_id,
    )

    payroll = await get_payroll_for_period(
        db=db,
        employee_id=employee.id,
        year=year,
        month=month,
    )

    try:
        pdf_bytes = generate_payslip_pdf(
            payroll=payroll,
            joining_date=employee.joining_date,
        )
    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail="Payslip template is not configured on the server.",
        )

    filename = (
        f"payslip-{employee.employee_code}-{year}-{month:02d}.pdf"
    )

    return create_pdf_response(
        pdf_bytes=pdf_bytes,
        filename=filename,
    )
