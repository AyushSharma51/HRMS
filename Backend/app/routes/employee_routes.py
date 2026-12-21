from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.schemas.employee import (
    EmployeeCreate,
    EmployeeUpdate,
    EmployeeResponse,
)
from app.services import employee_service


router = APIRouter(
    prefix="/employees",
    tags=["Employees"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "/",
    response_model=EmployeeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
async def create_employee(
    employee_data: EmployeeCreate,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await employee_service.create_employee(
            db, employee_data
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.get("/", response_model=list[EmployeeResponse])
async def get_employees(
    company_id: int | None = None,
    db: AsyncSession = Depends(get_db)
):
    return await employee_service.get_employees(
        db, company_id
    )


@router.get("/deleted", response_model=list[EmployeeResponse])
async def get_deleted_employees(
    company_id: int | None = None,
    db: AsyncSession = Depends(get_db)
):
    return await employee_service.get_deleted_employees(
        db, company_id
    )


@router.delete("/{employee_id}", response_model=EmployeeResponse)
async def delete_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await employee_service.delete_employee(
            db, employee_id
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.patch(
    "/{employee_id}/restore",
    response_model=EmployeeResponse
)
async def restore_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await employee_service.restore_employee(
            db, employee_id
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.get("/{employee_id}", response_model=EmployeeResponse)
async def get_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await employee_service.get_employee(
            db, employee_id
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.patch(
    "/{employee_id}",
    response_model=EmployeeResponse,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
async def update_employee(
    employee_id: int,
    employee_data: EmployeeUpdate,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await employee_service.update_employee(
            db, employee_id, employee_data
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
