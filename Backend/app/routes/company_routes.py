from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.schemas.company import (
    CompanyCreate,
    CompanyUpdate,
    CompanyResponse,
)
from app.services import company_service


router = APIRouter(
    prefix="/companies",
    tags=["Companies"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "/",
    response_model=CompanyResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
def create_company(
    company_data: CompanyCreate,
    db: Session = Depends(get_db)
):
    try:
        return company_service.create_company(db, company_data)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.get("/", response_model=list[CompanyResponse])
def get_companies(db: Session = Depends(get_db)):
    return company_service.get_companies(db)


@router.get("/{company_id}", response_model=CompanyResponse)
def get_company(
    company_id: int,
    db: Session = Depends(get_db)
):
    try:
        return company_service.get_company(db, company_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.patch(
    "/{company_id}",
    response_model=CompanyResponse,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
def update_company(
    company_id: int,
    company_data: CompanyUpdate,
    db: Session = Depends(get_db)
):
    try:
        return company_service.update_company(
            db, company_id, company_data
        )
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
