from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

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
async def create_notice(
    notice_data: NoticeCreate,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await notice_service.create_notice(
            db, notice_data
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.get("/", response_model=list[NoticeResponse])
async def get_notices(
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
    db: AsyncSession = Depends(get_db)
):
    return await notice_service.get_notices(
        db,
        company_id,
        employee_id,
        include_scheduled
    )


@router.get("/{notice_id}", response_model=NoticeResponse)
async def get_notice(
    notice_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await notice_service.get_notice(
            db, notice_id
        )
    except NoticeNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))


@router.patch(
    "/{notice_id}",
    response_model=NoticeResponse,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
async def update_notice(
    notice_id: int,
    notice_data: NoticeUpdate,
    db: AsyncSession = Depends(get_db)
):
    try:
        return await notice_service.update_notice(
            db, notice_id, notice_data
        )
    except NoticeNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@router.delete(
    "/{notice_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_roles(Role.ADMIN, Role.HR))],
)
async def delete_notice(
    notice_id: int,
    db: AsyncSession = Depends(get_db)
):
    try:
        await notice_service.delete_notice(db, notice_id)
    except NoticeNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))
