from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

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
def create_payroll(
    payroll_data: PayrollCreate,
    db: Session = Depends(get_db)
):
    try:
        return payroll_service.create_payroll(db, payroll_data)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.get("/", response_model=list[PayrollResponse])
def get_payroll_records(db: Session = Depends(get_db)):
    return payroll_service.get_payroll_records(db)


@router.get("/employee/{employee_id}", response_model=list[PayrollResponse])
def get_employee_payroll(
    employee_id: int,
    db: Session = Depends(get_db)
):
    try:
        return payroll_service.get_employee_payroll(db, employee_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.get("/{payroll_id}", response_model=PayrollResponse)
def get_payroll(
    payroll_id: int,
    db: Session = Depends(get_db)
):
    try:
        return payroll_service.get_payroll(db, payroll_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
