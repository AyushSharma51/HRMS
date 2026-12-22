from datetime import timedelta

from app.core.access_control import check_company_access, get_user_employee
from app.repositories import holiday_repository
from app.schemas.holiday import HolidayCreate, HolidayUpdate
from app.services.attendance_service import month_range

async def list_holidays(db, current_user, year=None, month=None):
    employee = await get_user_employee(db, current_user)
    from_date = to_date = None
    if year and month:
        start, end = month_range(year, month)
        from_date, to_date = start, end - timedelta(days=1)
    return await holiday_repository.list_holidays(db, employee.company_id, from_date, to_date)


async def create_holiday(db, current_user, data: HolidayCreate):
    employee = await get_user_employee(db, current_user)
    if await holiday_repository.get_holiday_on_date(db, employee.company_id, data.holiday_date):
        raise ValueError("A holiday already exists on this date.")
    return await holiday_repository.create_holiday(
        db, {**data.model_dump(), "company_id": employee.company_id}
    )

class HolidayNotFoundError(ValueError):
    pass


async def update_holiday(db, current_user, holiday_id: int, data: HolidayUpdate):
    holiday = await holiday_repository.get_holiday_by_id(db, holiday_id)
    if holiday is None:
        raise HolidayNotFoundError("Holiday not found.")

    await check_company_access(db, current_user, holiday.company_id)

    changes = data.model_dump(exclude_unset=True)
    if not changes:
        raise ValueError("No update fields provided.")

    new_date = changes.get("holiday_date")
    if new_date is not None and new_date != holiday.holiday_date:
        if await holiday_repository.get_holiday_on_date(db, holiday.company_id, new_date):
            raise ValueError("A holiday already exists on this date.")

    return await holiday_repository.update_holiday(db, holiday, changes)


async def delete_holiday(db, current_user, holiday_id: int):
    holiday = await holiday_repository.get_holiday_by_id(db, holiday_id)
    if holiday is None:
        raise HolidayNotFoundError("Holiday not found.")

    await check_company_access(db, current_user, holiday.company_id)
    await holiday_repository.delete_holiday(db, holiday)