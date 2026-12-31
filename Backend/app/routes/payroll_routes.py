# Payroll routes: endpoints for creating, listing, viewing and updating payroll.

# Decimal is used for exact money values.
from decimal import Decimal

# FastAPI tools and the async database session type.
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

# Database session and authentication.
from app.database import get_db
from app.core.permissions import Role, get_current_user

# Request and response schemas.
from app.schemas.payroll import (
    PayrollCreate,
    PayrollUpdate,
    PayrollStatusUpdate,
    PayrollResponse,
    EmployeePayrollResponse,
    PayrollListResponse,
    PayrollBulkGenerateRequest,
    PayrollBulkGenerateResponse,
)

# Payroll business logic.
from app.services import payroll_service


# All routes in this file start with /payroll.
router = APIRouter(
    prefix="/payroll",
    tags=["Payroll"],
)


# POST /payroll/: create payroll. Any role restriction must happen in the service.
@router.post(
    "/",
    response_model=PayrollResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create payroll",
    description=(
        "Create payroll for an employee. Admin can create payroll "
        "across companies, while HR is restricted to their company."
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
# POST /payroll/generate: generate draft payroll for eligible employees.
@router.post(
    "/generate",
    response_model=PayrollBulkGenerateResponse,
    status_code=status.HTTP_200_OK,
    summary="Generate bulk payroll",
    description=(
        "Generate draft payroll for all eligible active employees. "
        "Admin can generate across companies, while HR is restricted "
        "to their own company. Existing payroll records are skipped."
    ),
)
async def generate_bulk_payroll(
    payroll_data: PayrollBulkGenerateRequest,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await payroll_service.generate_bulk_payroll(
        db,
        payroll_data,
        current_user,
    )
# GET /payroll/: filtered, paginated payroll list.
@router.get(
    "/",
    response_model=PayrollListResponse,  # Add this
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

    # Filter by employee.
    employee_id: int | None = Query(None, gt=0),

    # Filter by a single month and/or year.
    month: int | None = Query(None, ge=1, le=12),
    year: int | None = Query(None, ge=2000),

    # Filter by a period range.
    from_month: int | None = Query(None, ge=1, le=12),
    from_year: int | None = Query(None, ge=2000),
    to_month: int | None = Query(None, ge=1, le=12),
    to_year: int | None = Query(None, ge=2000),

    search: str | None = Query(None, min_length=1),

    # Filter by net payable amount.
    min_net_payable: Decimal | None = Query(None, ge=0),
    max_net_payable: Decimal | None = Query(None, ge=0),

    sort_by: str = Query(
        "created_at",
        description="Sort using a supported payroll repository field.",
    ),
    sort_order: str = Query(
        "desc",
        pattern="^(asc|desc)$",
    ),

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
        from_month=from_month,
        from_year=from_year,
        to_month=to_month,
        to_year=to_year,
        search=search,
        min_net_payable=min_net_payable,
        max_net_payable=max_net_payable,
        sort_by=sort_by,
        sort_order=sort_order,
    )

    # Employees get the employee version of the response schema.
    if current_user.role == Role.EMPLOYEE.value:
        result["items"] = [
            EmployeePayrollResponse.model_validate(item)
            for item in result["items"]
        ]

    return result


# GET /payroll/employee/{employee_id}: one employee's payroll history.
@router.get(
    "/employee/{employee_id}",
    response_model=list[PayrollResponse | EmployeePayrollResponse],
    summary="Get employee payroll history",
    description=(
        "Retrieve payroll history for a specific employee. "
        "Access is restricted according to role and company."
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


# GET /payroll/period: records between two periods.
# Declared before /{payroll_id} so 'period' is not read as an ID.
@router.get(
    "/period",
    summary="Get payroll by period range",
    description=(
        "Retrieve payroll records between two month/year periods "
        "with pagination and role-based access."
    ),
)
async def get_payroll_by_period(
    from_month: int = Query(..., ge=1, le=12),
    from_year: int = Query(..., ge=2000),
    to_month: int = Query(..., ge=1, le=12),
    to_year: int = Query(..., ge=2000),

    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),

    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    # Tuples compare year first, then month.
    if (from_year, from_month) > (to_year, to_month):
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
        page=page,
        page_size=page_size,
    )

    if current_user.role == Role.EMPLOYEE.value:
        result["items"] = [
            EmployeePayrollResponse.model_validate(item)
            for item in result["items"]
        ]

    return result


# GET /payroll/{payroll_id}: one payslip.
@router.get(
    "/{payroll_id}",
    response_model=PayrollResponse | EmployeePayrollResponse,
    summary="Get payroll by ID",
    description=(
        "Retrieve a single payslip by payroll ID. "
        "Access is restricted according to role and company."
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


# PATCH /payroll/{payroll_id}: update payroll. The role check is left to the service.
@router.patch(
    "/{payroll_id}",
    response_model=PayrollResponse,
    summary="Update payroll",
    description=(
        "Update an existing payroll record. Only Admin and HR "
        "can update payroll. HR is restricted to their company."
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

# PATCH /payroll/{payroll_id}/status: approve or mark payroll as paid.
@router.patch(
    "/{payroll_id}/status",
    response_model=PayrollResponse,
    summary="Update payroll status",
    description=(
        "Approve draft payroll or mark approved payroll as paid. "
        "Only Admin and HR can update payroll status. "
        "HR is restricted to their company."
    ),
)
async def update_payroll_status(
    payroll_id: int,
    payroll_data: PayrollStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await payroll_service.update_payroll_status(
        db,
        payroll_id,
        payroll_data,
        current_user,
    )