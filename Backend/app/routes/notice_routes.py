
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
from app.core.access_control import (
    check_company_access,
    get_user_company_id,
)
from app.database import get_db
from app.models.user import User
from app.schemas.notice import (
    NoticeCreate,
    NoticeResponse,
    NoticeUpdate,
)
from app.services import notice_service
from app.services.notice_service import NoticeNotFoundError


router = APIRouter(
    prefix="/notices",
    tags=["Notices"],
)


# --------------------------------------------------
# Create notice
# --------------------------------------------------

@router.post(
    "/",
    response_model=NoticeResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_notice(
    notice_data: NoticeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    if notice_data.company_id is not None:
        await check_company_access(
            db,
            current_user,
            notice_data.company_id,
        )

    try:
        return await notice_service.create_notice(
            db,
            notice_data,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Get notices
# --------------------------------------------------

@router.get("/", response_model=list[NoticeResponse])
async def get_notices(
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Only Admin can request scheduled notices.
    if current_user.role != Role.ADMIN.value:
        include_scheduled = False

    if current_user.role == Role.EMPLOYEE.value:
        if (
            employee_id is not None
            and employee_id != current_user.employee_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only access notices intended for you.",
            )

        employee_id = current_user.employee_id

    if current_user.role != Role.ADMIN.value:
        own_company_id = await get_user_company_id(
            db,
            current_user,
        )

        if own_company_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not associated with a company.",
            )

        if (
            company_id is not None
            and company_id != own_company_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot access notices from another company.",
            )

        company_id = own_company_id

    return await notice_service.get_notices(
        db,
        current_user,
        company_id=company_id,
        employee_id=employee_id,
        include_scheduled=include_scheduled,
    )


# --------------------------------------------------
# Get individual notice
# --------------------------------------------------

@router.get(
    "/{notice_id}",
    response_model=NoticeResponse,
)
async def get_notice(
    notice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await notice_service.get_notice(
            db,
            notice_id,
            current_user,
        )
    except NoticeNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Update notice
# --------------------------------------------------

@router.patch(
    "/{notice_id}",
    response_model=NoticeResponse,
)
async def update_notice(
    notice_id: int,
    notice_data: NoticeUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    update_data = notice_data.model_dump(
        exclude_unset=True
    )

    if update_data.get("company_id") is not None:
        await check_company_access(
            db,
            current_user,
            update_data["company_id"],
        )

    try:
        return await notice_service.update_notice(
            db,
            notice_id,
            notice_data,
            current_user,
        )
    except NoticeNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Delete notice
# --------------------------------------------------

@router.delete(
    "/{notice_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_notice(
    notice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        await notice_service.delete_notice(
            db,
            notice_id,
            current_user,
        )
    except NoticeNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error
