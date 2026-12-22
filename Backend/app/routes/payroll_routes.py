from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.permissions import Role
from app.core.permissions import get_current_user

from app.schemas.payroll import (
    PayrollCreate,
    PayrollUpdate,
    PayrollResponse,
    EmployeePayrollResponse,
)

from app.services import payroll_service


router = APIRouter(
    prefix="/payroll",
    tags=["Payroll"],
)


@router.post(
    "/",
    response_model=PayrollResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create payroll",
    description=(
        "Create a payroll record for an employee. "
        "Accessible to Admin and HR users. "
        "HR users can only create payroll for employees in their company."
    ),
)
async def create_payroll(
    payroll_data: PayrollCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await payroll_service.create_payroll(
        db,
        payroll_data,
        current_user,
    )


@router.get(
    "/",
    summary="Get payroll records",
    description=(
        "Retrieve payroll records with pagination, searching, "
        "filtering and sorting. Admin can view all companies, "
        "HR can view their company, and employees can view their own records."
    ),
)
async def get_payroll_records(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),

    employee_id: int | None = Query(None, gt=0),
    month: int | None = Query(None, ge=1, le=12),
    year: int | None = Query(None, ge=2000),

    search: str | None = Query(None, min_length=1),

    min_net_payable: Decimal | None = Query(None, ge=0),
    max_net_payable: Decimal | None = Query(None, ge=0),

    sort_by: str = Query(
        "created_at",
        description=(
            "Allowed: id, employee_id, employee_name, month, year, "
            "basic, gross_earnings, total_deductions, "
            "total_net_payable, created_at"
        ),
    ),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),

    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    result = await payroll_service.get_payroll_records(
        db,
        current_user,
        page=page,
        page_size=page_size,
        employee_id=employee_id,
        month=month,
        year=year,
        search=search,
        min_net_payable=min_net_payable,
        max_net_payable=max_net_payable,
        sort_by=sort_by,
        sort_order=sort_order,
    )

    if current_user.role == Role.EMPLOYEE.value:
        result["items"] = [
            EmployeePayrollResponse.model_validate(item)
            for item in result["items"]
        ]

    return result


@router.get(
    "/employee/{employee_id}",
    response_model=list[PayrollResponse | EmployeePayrollResponse],
    summary="Get employee payroll history",
    description=(
        "Retrieve all payroll records for a specific employee. "
        "Admin can access all employees, HR can access employees "
        "in their company, and employees can access only their own records."
    ),
)
async def get_employee_payroll(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    records = await payroll_service.get_employee_payroll(
        db,
        employee_id,
        current_user,
    )

    if current_user.role == Role.EMPLOYEE.value:
        return [
            EmployeePayrollResponse.model_validate(record)
            for record in records
        ]

    return records


@router.get(
    "/period",
    response_model=list[PayrollResponse | EmployeePayrollResponse],
    summary="Get payroll by period range",
    description=(
        "Retrieve payroll records between two month/year periods. "
        "Admin can view all companies, HR can view their company, "
        "and employees can view only their own records."
    ),
)
async def get_payroll_by_period(
    from_month: int = Query(..., ge=1, le=12),
    from_year: int = Query(..., ge=2000),
    to_month: int = Query(..., ge=1, le=12),
    to_year: int = Query(..., ge=2000),

    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    start_period = (from_year, from_month)
    end_period = (to_year, to_month)

    if start_period > end_period:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Start period cannot be later than end period.",
        )

    result = await payroll_service.get_payroll_records(
        db,
        current_user,
        from_month=from_month,
        from_year=from_year,
        to_month=to_month,
        to_year=to_year,
        page=1,
        page_size=100,
    )

    records = result["items"]

    if current_user.role == Role.EMPLOYEE.value:
        return [
            EmployeePayrollResponse.model_validate(record)
            for record in records
        ]

    return records


@router.get(
    "/{payroll_id}",
    response_model=PayrollResponse | EmployeePayrollResponse,
    summary="Get payroll by ID",
    description=(
        "Retrieve a single payslip by its payroll ID. "
        "Access is restricted according to the user's role and company."
    ),
)
async def get_payroll(
    payroll_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    payroll = await payroll_service.get_payroll(
        db,
        payroll_id,
        current_user,
    )

    if current_user.role == Role.EMPLOYEE.value:
        return EmployeePayrollResponse.model_validate(payroll)

    return payroll


@router.patch(
    "/{payroll_id}",
    response_model=PayrollResponse,
    summary="Update payroll",
    description=(
        "Update an existing payroll record. "
        "Only Admin and HR users can update payroll. "
        "HR users are restricted to their own company."
    ),
)
async def update_payroll(
    payroll_id: int,
    payroll_data: PayrollUpdate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await payroll_service.update_payroll(
        db,
        payroll_id,
        payroll_data,
        current_user,
    )
