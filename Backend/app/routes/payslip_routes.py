# Payslip route: lets an employee download their own payslip as a PDF.

# Allows type hints to be evaluated later.
from __future__ import annotations

# FastAPI tools; Response is used to send the raw PDF bytes.
from fastapi import APIRouter, Depends, HTTPException, Response
# select builds queries; AsyncSession runs them.
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# Authentication, database session, models and the PDF generator.
from app.core.permissions import get_current_user
from app.database import get_db
from app.models.employee import Employee
from app.models.payroll import Payroll
from app.utils.payslip_generator import generate_payslip_pdf

# No prefix: the full path is written on the route.
router = APIRouter(
    tags=["Payroll"],
)


# GET /payslip/{year}/{month}: download the logged-in user's payslip.
@router.get("/payslip/{year}/{month}", response_class=Response)
async def download_payslip(
    year: int,
    month: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    # Employees can download only their own payslips.
    if not user.employee_id:
        raise HTTPException(
            status_code=403,
            detail="Your account is not linked to an employee.",
        )

    # Validate the requested period.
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

    # The employee ID comes from the logged-in user, not from the URL.
    payroll_result = await db.execute(
        select(Payroll).where(
            Payroll.employee_id == user.employee_id,
            Payroll.year == year,
            Payroll.month == month,
        )
    )
    # Returns one row or None; raises an error if there are several.
    payroll = payroll_result.scalar_one_or_none()

    if payroll is None:
        raise HTTPException(
            status_code=404,
            detail="Payslip not available for this period.",
        )

    # Joining date is not part of the payroll snapshot, so fetch it from
    # Employee. All other historical employee/payroll details come from Payroll.
    employee_result = await db.execute(
        select(Employee.joining_date).where(
            Employee.id == payroll.employee_id
        )
    )
    joining_date = employee_result.scalar_one_or_none()

    # Build the PDF in memory.
    try:
        pdf_bytes = generate_payslip_pdf(
            payroll=payroll,
            joining_date=joining_date,
        )
    except FileNotFoundError:
        # A missing template is a server setup problem.
        raise HTTPException(
            status_code=500,
            detail="Payslip template is not configured on the server.",
        )

    # Example: payslip-2026-03.pdf
    filename = f"payslip-{year}-{month:02d}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            # Makes the browser download the file.
            "Content-Disposition": f'attachment; filename="{filename}"',
            # Payslips are private, so they must not be cached.
            "Cache-Control": "private, no-store",
            # Stops the browser from guessing a different file type.
            "X-Content-Type-Options": "nosniff",
        },
    )