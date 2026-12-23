from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from sqlalchemy.ext.asyncio import AsyncSession
from app.core.permissions import Role
from app.core.access_control import check_employee_access, get_user_company_id, get_user_employee
from app.core.permissions import Role
from app.models.user import User
from app.repositories import attendance_repository, employee_repository, holiday_repository
from app.schemas.attendance import AttendanceCreate, AttendanceUpdate, CorrectionCreate, CorrectionDecision

IST = ZoneInfo("Asia/Kolkata")


class AttendanceNotFoundError(ValueError):
    pass


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def today_ist() -> date:
    return datetime.now(IST).date()


def month_range(year: int, month: int) -> tuple[date, date]:
    """[start, end) - end is the first day of the next month."""
    start = date(year, month, 1)
    end = date(year + (month == 12), (month % 12) + 1, 1)
    return start, end

async def check_in(db: AsyncSession, current_user: User, work_mode: str = "office"):
    employee = await get_user_employee(db, current_user)
    day = today_ist()

    if await attendance_repository.get_record_for_day(db, employee.id, day) is not None:
        raise ValueError("You have already checked in today.")      # -> 409/400 in route

    holiday = await holiday_repository.get_holiday_on_date(db, employee.company_id, day)

    return await attendance_repository.create_record(db, {
        "employee_id": employee.id,
        "work_date": day,
        "check_in_at": now_utc(),
        "status": "holiday" if holiday else "present",
        "work_mode": work_mode,
        "source": "web",
    })

async def check_out(db: AsyncSession, current_user: User):
    employee = await get_user_employee(db, current_user)
    record = await attendance_repository.get_record_for_day(db, employee.id, today_ist())

    if record is None or record.check_in_at is None:
        raise ValueError("You have not checked in today.")
    if record.check_out_at is not None:
        raise ValueError("You have already checked out today.")

    out_at = now_utc()
    minutes = max(int((out_at - record.check_in_at).total_seconds() // 60), 0)

    status = record.status
    if status != "holiday":
        status = "half_day" if minutes < 240 else "present"

    return await attendance_repository.update_record(db, record, {
        "check_out_at": out_at,
        "total_minutes": minutes,
        "status": status,
    })

async def create_manual_record(db, current_user, data: AttendanceCreate):
    await check_employee_access(db, current_user, data.employee_id)   # 404 / 403 / company scope
    if await attendance_repository.get_record_for_day(db, data.employee_id, data.work_date):
        raise ValueError("An attendance record already exists for this employee and date.")
    payload = data.model_dump()
    payload["source"] = "manual"
    return await attendance_repository.create_record(db, payload)


async def update_record(db, current_user, record_id: int, data: AttendanceUpdate):
    record = await attendance_repository.get_record_by_id(db, record_id)
    if record is None:
        raise AttendanceNotFoundError("Attendance record not found.")
    await check_employee_access(db, current_user, record.employee_id)
    changes = data.model_dump(exclude_unset=True)
    if not changes:
        raise ValueError("No update fields provided.")
    return await attendance_repository.update_record(db, record, changes)

async def review_correction(db, current_user, correction_id: int, decision: CorrectionDecision):
    correction = await attendance_repository.get_correction_by_id(db, correction_id)
    if correction is None:
        raise AttendanceNotFoundError("Correction request not found.")
    if correction.status != "pending":
        raise ValueError("This correction request was already reviewed.")
    if correction.employee_id == current_user.employee_id:
        raise ValueError("You cannot review your own correction request.")

    await check_employee_access(db, current_user, correction.employee_id)

    updated = await attendance_repository.update_correction(db, correction, {
        "status": decision.status,
        "reviewed_by_id": current_user.id,
        "reviewed_at": now_utc(),
        "review_note": decision.review_note,
    })

    if decision.status == "approved":
        record = await attendance_repository.get_record_for_day(
            db, correction.employee_id, correction.work_date
        ) or await attendance_repository.create_record(db, {
            "employee_id": correction.employee_id,
            "work_date": correction.work_date,
            "status": "present",
            "work_mode": "office",
            "source": "correction",
        })

        changes = {}
        if correction.requested_check_in_at:
            changes["check_in_at"] = correction.requested_check_in_at
        if correction.requested_check_out_at:
            changes["check_out_at"] = correction.requested_check_out_at
        if "check_in_at" in changes and "check_out_at" in changes:
            changes["total_minutes"] = int(
                (changes["check_out_at"] - changes["check_in_at"]).total_seconds() // 60
            )
        await attendance_repository.update_record(db, record, changes)

    return updated


async def get_my_records(db, current_user, from_date=None, to_date=None):
    employee = await get_user_employee(db, current_user)
    return await attendance_repository.list_records(
        db,
        employee.company_id,
        employee_id=employee.id,
        from_date=from_date,
        to_date=to_date,
        limit=100,
    )


async def get_my_summary(db, current_user, month: int, year: int):
    employee = await get_user_employee(db, current_user)
    start, end = month_range(year, month)
    rows = await attendance_repository.monthly_summary(db, employee.id, start, end)

    by_status = {status: days for status, days, _, _ in rows}
    recorded_days = sum(days for _, days, _, _ in rows)
    present_days = by_status.get("present", 0) + by_status.get("late", 0)

    return {
        "present_days": present_days,
        "late_days": by_status.get("late", 0),
        "absent_days": by_status.get("absent", 0),
        "on_leave_days": by_status.get("on_leave", 0),
        "total_minutes": sum(minutes for _, _, minutes, _ in rows),
        "overtime_minutes": sum(overtime for _, _, _, overtime in rows),
        "attendance_percent": round(present_days / max(recorded_days, 1) * 100, 1),
    }


async def get_records(
    db,
    current_user,
    company_id=None,
    employee_id=None,
    from_date=None,
    to_date=None,
    status=None,
    work_mode=None,
    search=None,
    sort_by="work_date",
    sort_order="desc",
    offset=0,
    limit=50,
):
    if current_user.role != Role.ADMIN.value:
        own_company = await get_user_company_id(db, current_user)
        if company_id is not None and company_id != own_company:
            raise PermissionError("You cannot access attendance from another company.")
        company_id = own_company

    items = await attendance_repository.list_records(
        db, company_id, employee_id, from_date, to_date, status,
        work_mode, search, sort_by, sort_order, offset, limit,
    )
    total = await attendance_repository.count_records(
        db, company_id, employee_id, from_date, to_date, status, work_mode, search,
    )
    pages = (total + limit - 1) // limit if limit else 0
    return {"items": items, "total": total, "offset": offset, "limit": limit, "pages": pages}


async def get_record(db, current_user, record_id: int):
    record = await attendance_repository.get_record_by_id(db, record_id)
    if record is None:
        raise AttendanceNotFoundError("Attendance record not found.")
    await check_employee_access(db, current_user, record.employee_id)
    return record

async def get_dashboard(db, current_user, day: date | None = None):
    employee = await get_user_employee(db, current_user)
    day = day or today_ist()

    counts = await attendance_repository.status_counts(db, employee.company_id, day)
    active = await employee_repository.get_active_employees_by_company(db, employee.company_id)

    return {
        "date": day,
        "total_employees": len(active),
        "present": counts.get("present", 0) + counts.get("late", 0),
        "late": counts.get("late", 0),
        "absent": counts.get("absent", 0),
        "on_leave": counts.get("on_leave", 0),
        "not_checked_in": max(len(active) - sum(counts.values()), 0),
        "average_minutes": await attendance_repository.average_minutes(db, employee.company_id, day),
    }


async def request_correction(db, current_user, data: CorrectionCreate):
    employee = await get_user_employee(db, current_user)

    if await attendance_repository.get_pending_correction_for_day(db, employee.id, data.work_date):
        raise ValueError("A correction request for this date is already pending.")

    record = await attendance_repository.get_record_for_day(db, employee.id, data.work_date)

    return await attendance_repository.create_correction(db, {
        "employee_id": employee.id,
        "attendance_id": record.id if record else None,
        "work_date": data.work_date,
        "requested_check_in_at": data.requested_check_in_at,
        "requested_check_out_at": data.requested_check_out_at,
        "reason": data.reason,
        "status": "pending",
    })


async def get_my_corrections(db, current_user):
    employee = await get_user_employee(db, current_user)
    return await attendance_repository.list_corrections(db, employee_id=employee.id)


async def list_corrections(db, current_user, status=None, offset=0, limit=50):
    company_id = (
        None
        if current_user.role == Role.ADMIN.value
        else await get_user_company_id(db, current_user)
    )
    return await attendance_repository.list_corrections(
        db, company_id, status, None, offset, limit
    )