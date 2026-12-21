from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.schemas.payroll import (
    PayrollCreate,
    PayrollResponse,
)
from app.services import payroll_service


router = APIRouter(
    prefix="/payroll",
    tags=["Payroll"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "/",
    response_model=PayrollResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
async def create_payroll(
    payroll_data: PayrollCreate,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await payroll_service.create_payroll(
            db, payroll_data
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.get("/", response_model=list[PayrollResponse])
async def get_payroll_records(
    db: AsyncSession = Depends(get_db)
):
    return await payroll_service.get_payroll_records(db)


@router.get(
    "/employee/{employee_id}",
    response_model=list[PayrollResponse]
)
async def get_employee_payroll(
    employee_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await payroll_service.get_employee_payroll(
            db, employee_id
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.get("/{payroll_id}", response_model=PayrollResponse)
async def get_payroll(
    payroll_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await payroll_service.get_payroll(
            db, payroll_id
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
