from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.schemas.notice import NoticeCreate, NoticeResponse, NoticeUpdate
from app.services import notice_service
from app.services.notice_service import NoticeNotFoundError


router = APIRouter(
    prefix="/notices",
    tags=["Notices"],
    dependencies=[Depends(get_current_user)],
)


@router.post(
    "/",
    response_model=NoticeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
def create_notice(notice_data: NoticeCreate, db: Session = Depends(get_db)):
    # Create a new notice.
    try:
        return notice_service.create_notice(db, notice_data)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.get("/", response_model=list[NoticeResponse])
def get_notices(
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
    db: Session = Depends(get_db),
):
    # List notices, optionally filtered by company or viewing employee.
    return notice_service.get_notices(db, company_id, employee_id, include_scheduled)


@router.get("/{notice_id}", response_model=NoticeResponse)
def get_notice(notice_id: int, db: Session = Depends(get_db)):
    # Fetch a single notice.
    try:
        return notice_service.get_notice(db, notice_id)
    except NoticeNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.patch(
    "/{notice_id}",
    response_model=NoticeResponse,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
def update_notice(
    notice_id: int, notice_data: NoticeUpdate, db: Session = Depends(get_db)
):
    # Partially update a notice: missing notice is 404, invalid data is 400.
    try:
        return notice_service.update_notice(db, notice_id, notice_data)
    except NoticeNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.delete(
    "/{notice_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
def delete_notice(notice_id: int, db: Session = Depends(get_db)):
    # Soft delete a notice.
    try:
        notice_service.delete_notice(db, notice_id)
    except NoticeNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))