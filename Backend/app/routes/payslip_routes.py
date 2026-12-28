from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import get_current_user
from app.database import get_db
from app.models.employee import Employee
from app.models.payroll import Payroll
from app.utils.payslip_generator import generate_payslip_pdf

router = APIRouter(
    tags=["Payroll"],
)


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

    payroll_result = await db.execute(
        select(Payroll).where(
            Payroll.employee_id == user.employee_id,
            Payroll.year == year,
            Payroll.month == month,
        )
    )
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

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
