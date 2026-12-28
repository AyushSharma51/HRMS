# Leave routes: leave types, balance, applying, listing and review.

# Literal restricts a parameter to a fixed set of values.
from typing import Literal

# FastAPI tools and the async database session type.
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

# Leave policy, authentication, database session and User model.
from app.core.leave_policy import LEAVE_ALLOWANCE, LeaveType
from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.models.user import User
# Request and response schemas.
from app.schemas.leave import (
    LeaveBalanceItem,
    LeaveCreate,
    LeaveListResponse,
    LeaveResponse,
    LeaveReview,
)
# Business logic and its not-found error.
from app.services import leave_service
from app.services.leave_service import LeaveNotFoundError


# All routes in this file start with /leaves.
router = APIRouter(prefix="/leaves", tags=["Leaves"])


# GET /leaves/types: every leave type with its allowance.
@router.get("/types")
async def get_leave_types(
    current_user: User = Depends(get_current_user),
):
    return [
        {
            "leave_type": leave_type.value,
            "allowance": LEAVE_ALLOWANCE[leave_type],
        }
        for leave_type in LeaveType
    ]


# GET /leaves/balance: the user's own balance, optionally for a given year.
@router.get("/balance", response_model=list[LeaveBalanceItem])
async def get_my_balance(
    year: int | None = Query(default=None, ge=2000),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await leave_service.get_balance(db, current_user, year)


# POST /leaves/: apply for leave.
@router.post("/", response_model=LeaveResponse, status_code=status.HTTP_201_CREATED)
async def apply_for_leave(
    leave_data: LeaveCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await leave_service.apply_leave(db, current_user, leave_data)
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error


# GET /leaves/me: the user's own leaves with filters, sorting and pagination.
@router.get("/me", response_model=list[LeaveResponse])
async def get_my_leaves(
    year: int | None = Query(default=None, ge=2000),
    leave_status: str | None = Query(default=None, alias="status"),
    leave_type: LeaveType | None = None,
    sort_by: Literal[
        "from_date", "to_date", "total_days", "created_at"
    ] = "from_date",
    sort_order: Literal["asc", "desc"] = "desc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await leave_service.get_my_leaves(
        db,
        current_user,
        year,
        leave_status,
        # Pass the enum's plain value to the service.
        leave_type=leave_type.value if leave_type else None,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


# GET /leaves/: list leaves (Admin and HR only).
@router.get("/", response_model=LeaveListResponse)
async def get_all_leaves(
    company_id: int | None = None,
    employee_id: int | None = None,
    leave_type: LeaveType | None = None,
    leave_status: str | None = Query(default=None, alias="status"),
    year: int | None = Query(default=None, ge=2000),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    sort_by: Literal[
        "from_date", "to_date", "total_days", "created_at"
    ] = "created_at",
    sort_order: Literal["asc", "desc"] = "desc",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await leave_service.list_leaves(
            db,
            current_user,
            company_id=company_id,
            employee_id=employee_id,
            leave_type=leave_type.value if leave_type else None,
            status_filter=leave_status,
            year=year,
            page=page,
            page_size=page_size,
            sort_by=sort_by,
            sort_order=sort_order,
        )
    # Access that is not allowed is returned as 403 Forbidden.
    except PermissionError as error:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(error)) from error


# GET /leaves/{leave_id}: one leave. Declared after /types, /balance and /me.
@router.get("/{leave_id}", response_model=LeaveResponse)
async def get_leave(
    leave_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await leave_service.get_leave(db, current_user, leave_id)
    except LeaveNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error


# PATCH /leaves/{leave_id}/review: review a leave request (Admin and HR only).
@router.patch("/{leave_id}/review", response_model=LeaveResponse)
async def review_leave(
    leave_id: int,
    decision: LeaveReview,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await leave_service.review_leave(db, current_user, leave_id, decision)
    except LeaveNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error