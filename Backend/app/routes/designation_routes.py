from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.schemas.designation import (
    DesignationCreate,
    DesignationUpdate,
    DesignationResponse,
)
from app.services import designation_service


router = APIRouter(
    prefix="/designations",
    tags=["Designations"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "/",
    response_model=DesignationResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
async def create_designation(
    designation_data: DesignationCreate,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await designation_service.create_designation(
            db, designation_data
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.get("/", response_model=list[DesignationResponse])
async def get_designations(
    company_id: int | None = None,
    db: AsyncSession = Depends(get_db)
):
    return await designation_service.get_designations(
        db, company_id
    )


@router.get("/{designation_id}", response_model=DesignationResponse)
async def get_designation(
    designation_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await designation_service.get_designation(
            db, designation_id
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.patch(
    "/{designation_id}",
    response_model=DesignationResponse,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
async def update_designation(
    designation_id: int,
    designation_data: DesignationUpdate,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await designation_service.update_designation(
            db, designation_id, designation_data
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
