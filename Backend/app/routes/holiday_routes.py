from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role, get_current_user, require_roles
from app.database import get_db
from app.models.user import User
from app.schemas.holiday import HolidayCreate, HolidayResponse, HolidayUpdate
from app.services import holiday_service
from app.services.holiday_service import HolidayNotFoundError


router = APIRouter(prefix="/holidays", tags=["Holidays"])

@router.get("/", response_model=list[HolidayResponse])
async def list_holidays(
    year: int | None = Query(default=None, ge=2000),
    month: int | None = Query(default=None, ge=1, le=12),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await holiday_service.list_holidays(db, current_user, year, month)

@router.delete("/{holiday_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_holiday(
    holiday_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    try:
        await holiday_service.delete_holiday(db, current_user, holiday_id)
    except HolidayNotFoundError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error

