# Notice routes: endpoints for creating, listing, viewing, updating and deleting notices.

# Literal restricts a parameter to a fixed set of values.
from typing import Literal

# FastAPI tools for routing, query validation and errors.
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    status,
)
# AwareDatetime requires a timezone; AsyncSession is the async database session.
from pydantic import AwareDatetime
from sqlalchemy.ext.asyncio import AsyncSession

# Roles, current user and role checking.
from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
# Database session, User model, schemas and business logic.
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


# All routes in this file start with /notices.
router = APIRouter(
    prefix="/notices",
    tags=["Notices"],
)


# POST /notices/: create a notice (Admin and HR only).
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


# GET /notices/: paginated list with search, filters and sorting.
@router.get(
    "/",
    response_model=NoticeListResponse,
    summary="Get all Notices",
    description="Retrieve notices with pagination, search, filtering, sorting, and role-based access.",
)
async def get_notices(
    # Pagination: page_size is capped at 100.
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),

    # Text search.
    search: str | None = Query(
        default=None,
        min_length=1,
        max_length=200,
    ),

    # Filters.
    company_id: int | None = Query(default=None, gt=0),
    employee_id: int | None = Query(default=None, gt=0),

    category: NoticeCategory | None = None,
    audience_type: AudienceType | None = None,

    is_important: bool | None = None,
    is_pinned: bool | None = None,

    # Whether to include notices scheduled for the future.
    include_scheduled: bool = False,

    # Creation date range.
    created_from: AwareDatetime | None = None,
    created_to: AwareDatetime | None = None,

    # Sorting: only these fields are allowed.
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
        # Pass plain enum values to the service.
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


# GET /notices/{notice_id}: view one notice.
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


# PATCH /notices/{notice_id}: update a notice (Admin and HR only).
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


# DELETE /notices/{notice_id}: soft delete (Admin and HR only).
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