from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.models.user import User
from app.schemas.attendance import (
    AttendanceCreate,
    AttendanceDashboard,
    AttendanceList,
    AttendanceResponse,
    AttendanceSummary,
    AttendanceUpdate,
    CorrectionCreate,
    CorrectionDecision,
    CorrectionResponse,
)
from app.services import attendance_service
from app.services.attendance_service import AttendanceNotFoundError


router = APIRouter(prefix="/attendance", tags=["Attendance"])


# Endpoint to mark the attendance check-in of the currently logged-in user.
@router.post("/check-in", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
async def check_in(
    work_mode: str = "office",  # Specifies the work mode, defaulting to office.
    db: AsyncSession = Depends(get_db),  # Provides the database session.
    current_user: User = Depends(get_current_user),  # Gets the authenticated user.
):
    try:
        # Calls the attendance service to process the user's check-in.
        return await attendance_service.check_in(db, current_user, work_mode)
    except ValueError as error:
        # Raises a conflict error if the check-in cannot be completed.
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error


@router.post("/check-out", response_model=AttendanceResponse)
async def check_out(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await attendance_service.check_out(db, current_user)
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error


@router.get("/me", response_model=list[AttendanceResponse])
async def get_my_records(
    from_date: date | None = None,
    to_date: date | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await attendance_service.get_my_records(db, current_user, from_date, to_date)


@router.get("/me/summary", response_model=AttendanceSummary)
async def get_my_summary(
    month: int = Query(ge=1, le=12),
    year: int = Query(ge=2000),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await attendance_service.get_my_summary(db, current_user, month, year)

@router.post("/corrections", response_model=CorrectionResponse, status_code=status.HTTP_201_CREATED)
async def request_correction(
    correction_data: CorrectionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await attendance_service.request_correction(db, current_user, correction_data)
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error


@router.get("/corrections/me", response_model=list[CorrectionResponse])
async def get_my_corrections(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await attendance_service.get_my_corrections(db, current_user)


@router.get("/dashboard", response_model=AttendanceDashboard)
async def get_dashboard(
    day: date | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    return await attendance_service.get_dashboard(db, current_user, day)


@router.get("/corrections", response_model=list[CorrectionResponse])
async def list_corrections(
    review_status: str | None = Query(default=None, alias="status"),
    offset: int = 0,
    limit: int = Query(default=50, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    return await attendance_service.list_corrections(db, current_user, review_status, offset, limit)


@router.patch("/corrections/{correction_id}", response_model=CorrectionResponse)
async def review_correction(
    correction_id: int,
    decision: CorrectionDecision,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await attendance_service.review_correction(db, current_user, correction_id, decision)
    except AttendanceNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    
@router.get("/", response_model=AttendanceList)
async def get_records(
    company_id: int | None = None,
    employee_id: int | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
    record_status: str | None = Query(default=None, alias="status"),
    work_mode: str | None = None,
    search: str | None = None,
    sort_by: str = Query(default="work_date"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await attendance_service.get_records(
            db,
            current_user,
            company_id=company_id,
            employee_id=employee_id,
            from_date=from_date,
            to_date=to_date,
            status=record_status,
            work_mode=work_mode,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
            offset=offset,
            limit=limit,
        )
    except PermissionError as error:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(error)) from error

@router.post("/", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
async def create_record(
    record_data: AttendanceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await attendance_service.create_manual_record(db, current_user, record_data)
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error


@router.get("/{record_id}", response_model=AttendanceResponse)
async def get_record(
    record_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await attendance_service.get_record(db, current_user, record_id)
    except AttendanceNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error


@router.patch("/{record_id}", response_model=AttendanceResponse)
async def update_record(
    record_id: int,
    record_data: AttendanceUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await attendance_service.update_record(db, current_user, record_id, record_data)
    except AttendanceNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error