# Holiday routes: endpoints for listing, creating, updating and deleting holidays.

# FastAPI tools and the async database session type.
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

# Authentication and role checks, database session and User model.
from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.models.user import User
# Request and response schemas, business logic and its not-found error.
from app.schemas.holiday import HolidayCreate, HolidayResponse, HolidayUpdate
from app.services import holiday_service
from app.services.holiday_service import HolidayNotFoundError


# All routes in this file start with /holidays.
router = APIRouter(prefix="/holidays", tags=["Holidays"])

# GET /holidays/: list holidays, optionally filtered by year and month.
@router.get("/", response_model=list[HolidayResponse])
async def list_holidays(
    year: int | None = Query(default=None, ge=2000),
    month: int | None = Query(default=None, ge=1, le=12),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await holiday_service.list_holidays(db, current_user, year, month)

# POST /holidays/: create a holiday (Admin and HR only).
@router.post("/", response_model=HolidayResponse, status_code=status.HTTP_201_CREATED)
async def create_holiday(
    holiday_data: HolidayCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await holiday_service.create_holiday(db, current_user, holiday_data)
    except ValueError as error:
        # Business rule failures are returned as 400 Bad Request.
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error


# PATCH /holidays/{holiday_id}: update a holiday (Admin and HR only).
@router.patch("/{holiday_id}", response_model=HolidayResponse)
async def update_holiday(
    holiday_id: int,
    holiday_data: HolidayUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        return await holiday_service.update_holiday(db, current_user, holiday_id, holiday_data)
    # Checked before ValueError so a missing holiday can return 404.
    except HolidayNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error)) from error
    
# DELETE /holidays/{holiday_id}: delete a holiday (Admin and HR only).
@router.delete("/{holiday_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_holiday(
    holiday_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        # Nothing is returned, because the response is 204 No Content.
        await holiday_service.delete_holiday(db, current_user, holiday_id)
    except HolidayNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error