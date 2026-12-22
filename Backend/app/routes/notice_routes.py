from typing import Literal

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    status,
)
from pydantic import AwareDatetime
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
from app.database import get_db
from app.models.user import User
from app.schemas.notice import (
    AudienceType,
    NoticeCategory,
    NoticeCreate,
    NoticeListResponse,
    NoticeResponse,
    NoticeUpdate,
)
from app.services import notice_service


router = APIRouter(
    prefix="/notices",
    tags=["Notices"],
)


@router.post(
    "/",
    response_model=NoticeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create Notice",
    description="Create a new company-wide or individual employee notice.",
)
async def create_notice(
    notice_data: NoticeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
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


@router.get(
    "/",
    response_model=NoticeListResponse,
    summary="Get all Notices",
    description="Retrieve notices with pagination, search, filtering, sorting, and role-based access.",
)
async def get_notices(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),

    search: str | None = Query(
        default=None,
        min_length=1,
        max_length=200,
    ),

    company_id: int | None = Query(default=None, gt=0),
    employee_id: int | None = Query(default=None, gt=0),

    category: NoticeCategory | None = None,
    audience_type: AudienceType | None = None,

    is_important: bool | None = None,
    is_pinned: bool | None = None,

    include_scheduled: bool = False,

    created_from: AwareDatetime | None = None,
    created_to: AwareDatetime | None = None,

    sort_by: Literal[
        "title",
        "created_at",
        "scheduled_at",
        "is_important",
        "is_pinned",
    ] = "created_at",

    sort_order: Literal["asc", "desc"] = "desc",

    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await notice_service.get_notices(
        db,
        current_user,
        company_id=company_id,
        employee_id=employee_id,
        include_scheduled=include_scheduled,
        search=search,
        category=category.value if category else None,
        audience_type=(
            audience_type.value if audience_type else None
        ),
        is_important=is_important,
        is_pinned=is_pinned,
        created_from=created_from,
        created_to=created_to,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{notice_id}",
    response_model=NoticeResponse,
    summary="Get Notice by ID",
    description="Retrieve a specific notice by its ID.",
)
async def get_notice(
    notice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await notice_service.get_notice(
        db,
        notice_id,
        current_user,
    )


@router.patch(
    "/{notice_id}",
    response_model=NoticeResponse,
    summary="Update Notice",
    description="Update an existing notice. Admin and HR users can update notices within their permitted company scope.",
)
async def update_notice(
    notice_id: int,
    notice_data: NoticeUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        return await notice_service.update_notice(
            db,
            notice_id,
            notice_data,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


@router.delete(
    "/{notice_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete Notice",
    description="Soft-delete an existing notice.",
)
async def delete_notice(
    notice_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    await notice_service.delete_notice(
        db,
        notice_id,
        current_user,
    )
