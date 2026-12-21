
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
from app.core.access_control import (
    check_employee_access,
)
from app.database import get_db
from app.models.user import User
from app.schemas.payroll import (
    PayrollCreate,
    PayrollResponse,
)
from app.services import payroll_service


router = APIRouter(
    prefix="/payroll",
    tags=["Payroll"],
)


# --------------------------------------------------
# Create payroll
# --------------------------------------------------

@router.post(
    "/",
    response_model=PayrollResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_payroll(
    payroll_data: PayrollCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    await check_employee_access(
        db,
        current_user,
        payroll_data.employee_id,
    )

    try:
        return await payroll_service.create_payroll(
            db,
            payroll_data,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Get payroll records
# --------------------------------------------------

@router.get(
    "/",
    response_model=list[PayrollResponse],
)
async def get_payroll_records(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await payroll_service.get_payroll_records(
        db,
        current_user,
    )


# --------------------------------------------------
# Get payroll records for an employee
# --------------------------------------------------

@router.get(
    "/employee/{employee_id}",
    response_model=list[PayrollResponse],
)
async def get_employee_payroll(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await check_employee_access(
        db,
        current_user,
        employee_id,
    )

    try:
        return await payroll_service.get_employee_payroll(
            db,
            employee_id,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Get individual payroll record
# --------------------------------------------------

@router.get(
    "/{payroll_id}",
    response_model=PayrollResponse,
)
async def get_payroll(
    payroll_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await payroll_service.get_payroll(
            db,
            payroll_id,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error
