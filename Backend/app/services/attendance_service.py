# Attendance service: check in/out, manual records, corrections, lists and dashboard.

# Used to build short, stable cache keys.
import hashlib
import json

# Date and time tools; ZoneInfo provides the India timezone.
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

# Async database session type.
from sqlalchemy.ext.asyncio import AsyncSession

# Roles and access control helpers.
from app.core.permissions import Role
from app.core.access_control import (
    check_employee_access,
    get_user_company_id,
    get_user_employee,
)
# Cache helpers.
from app.core.cache import (
    get_cache,
    set_cache,
    delete_cache_pattern,
)
# User model, repositories and request schemas.
from app.models.user import User
from app.repositories import (
    attendance_repository,
    employee_repository,
    holiday_repository,
)
from app.schemas.attendance import (
    AttendanceCreate,
    AttendanceUpdate,
    CorrectionCreate,
    CorrectionDecision,
)


# Attendance dates follow Indian Standard Time.
IST = ZoneInfo("Asia/Kolkata")


# Separate error type for a missing record or correction request.
class AttendanceNotFoundError(ValueError):
    pass


# --------------------------------------------------
# CACHE HELPERS
# --------------------------------------------------

def attendance_cache_key(operation: str, current_user, **filters) -> str:
    """
    Generate a unique cache key using the user and request filters.
    This prevents different users or filter combinations from
    accidentally receiving the same cached data.
    """
    # Everything that can change the result goes into the key.
    payload = {
        "user_id": current_user.id,
        "role": current_user.role,
        **filters,
    }

    # sort_keys gives the same text for the same data; default=str handles dates.
    serialized = json.dumps(payload, sort_keys=True, default=str)
    digest = hashlib.sha256(serialized.encode("utf-8")).hexdigest()

    return f"attendance:{operation}:{digest}"


async def invalidate_attendance_cache():
    """
    Clear all attendance-related cache entries after a
    successful attendance or correction modification.
    """
    await delete_cache_pattern("attendance:*")


# --------------------------------------------------
# DATE / TIME HELPERS
# --------------------------------------------------

# Current time in UTC, used for stored timestamps.
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


# Today's date in India, used as the attendance day.
def today_ist() -> date:
    return datetime.now(IST).date()


def month_range(year: int, month: int) -> tuple[date, date]:
    """Return [start, end), where end is the first day of next month."""
    # (month == 12) adds 1 to the year only for December.
    start = date(year, month, 1)
    end = date(year + (month == 12), (month % 12) + 1, 1)
    return start, end


# --------------------------------------------------
# CHECK IN / CHECK OUT
# --------------------------------------------------

# Marks today's check-in for the logged-in employee.
async def check_in(
    db: AsyncSession,
    current_user: User,
    work_mode: str = "office",
):
    employee = await get_user_employee(db, current_user)
    day = today_ist()

    # Only one record is allowed per employee per day.
    if await attendance_repository.get_record_for_day(
        db, employee.id, day
    ) is not None:
        raise ValueError("You have already checked in today.")

    # A check-in on a holiday gets the status 'holiday'.
    holiday = await holiday_repository.get_holiday_on_date(
        db, employee.company_id, day
    )

    record = await attendance_repository.create_record(db, {
        "employee_id": employee.id,
        "work_date": day,
        "check_in_at": now_utc(),
        "status": "holiday" if holiday else "present",
        "work_mode": work_mode,
        "source": "web",
    })

    # Cached lists and summaries are now out of date.
    await invalidate_attendance_cache()
    return record


# Records check-out and calculates the time worked.
async def check_out(db: AsyncSession, current_user: User):
    employee = await get_user_employee(db, current_user)

    record = await attendance_repository.get_record_for_day(
        db, employee.id, today_ist()
    )

    if record is None or record.check_in_at is None:
        raise ValueError("You have not checked in today.")

    if record.check_out_at is not None:
        raise ValueError("You have already checked out today.")

    # Whole minutes worked, never below 0.
    out_at = now_utc()
    minutes = max(
        int((out_at - record.check_in_at).total_seconds() // 60),
        0,
    )

    status = record.status

    # Under 240 minutes (4 hours) counts as a half day; holidays keep their status.
    if status != "holiday":
        status = "half_day" if minutes < 240 else "present"

    updated = await attendance_repository.update_record(
        db,
        record,
        {
            "check_out_at": out_at,
            "total_minutes": minutes,
            "status": status,
        },
    )

    await invalidate_attendance_cache()
    return updated


# --------------------------------------------------
# MANUAL ATTENDANCE
# --------------------------------------------------

# Creates a record manually for an employee.
async def create_manual_record(
    db,
    current_user,
    data: AttendanceCreate,
):
    # Make sure the current user may manage this employee.
    await check_employee_access(
        db, current_user, data.employee_id
    )

    if await attendance_repository.get_record_for_day(
        db, data.employee_id, data.work_date
    ):
        raise ValueError(
            "An attendance record already exists for this employee and date."
        )

    # Mark the record as manually entered.
    payload = data.model_dump()
    payload["source"] = "manual"

    record = await attendance_repository.create_record(db, payload)

    await invalidate_attendance_cache()
    return record


# Updates selected fields of an existing record.
async def update_record(
    db,
    current_user,
    record_id: int,
    data: AttendanceUpdate,
):
    record = await attendance_repository.get_record_by_id(
        db, record_id
    )

    if record is None:
        raise AttendanceNotFoundError("Attendance record not found.")

    await check_employee_access(
        db, current_user, record.employee_id
    )

    # Keep only the fields the client actually sent.
    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise ValueError("No update fields provided.")

    updated = await attendance_repository.update_record(
        db, record, changes
    )

    await invalidate_attendance_cache()
    return updated


# --------------------------------------------------
# ATTENDANCE CORRECTIONS
# --------------------------------------------------

# Approves or rejects a pending correction request.
async def review_correction(
    db,
    current_user,
    correction_id: int,
    decision: CorrectionDecision,
):
    correction = await attendance_repository.get_correction_by_id(
        db, correction_id
    )

    if correction is None:
        raise AttendanceNotFoundError(
            "Correction request not found."
        )

    if correction.status != "pending":
        raise ValueError(
            "This correction request was already reviewed."
        )

    # Nobody may review their own request.
    if correction.employee_id == current_user.employee_id:
        raise ValueError(
            "You cannot review your own correction request."
        )

    await check_employee_access(
        db, current_user, correction.employee_id
    )

    updated = await attendance_repository.update_correction(
        db,
        correction,
        {
            "status": decision.status,
            "reviewed_by_id": current_user.id,
            "reviewed_at": now_utc(),
            "review_note": decision.review_note,
        },
    )

    # On approval, apply the requested times to the attendance record.
    if decision.status == "approved":
        record = await attendance_repository.get_record_for_day(
            db,
            correction.employee_id,
            correction.work_date,
        )

        # Create the day's record if it does not exist yet.
        if record is None:
            record = await attendance_repository.create_record(
                db,
                {
                    "employee_id": correction.employee_id,
                    "work_date": correction.work_date,
                    "status": "present",
                    "work_mode": "office",
                    "source": "correction",
                },
            )

        # Only the times that were requested get changed.
        changes = {}

        if correction.requested_check_in_at:
            changes["check_in_at"] = correction.requested_check_in_at

        if correction.requested_check_out_at:
            changes["check_out_at"] = correction.requested_check_out_at

        # Total minutes is recalculated only when both times were requested.
        if "check_in_at" in changes and "check_out_at" in changes:
            changes["total_minutes"] = int(
                (
                    changes["check_out_at"]
                    - changes["check_in_at"]
                ).total_seconds() // 60
            )

        if changes:
            await attendance_repository.update_record(
                db, record, changes
            )

    await invalidate_attendance_cache()
    return updated


# Creates a correction request for the logged-in employee.
async def request_correction(
    db,
    current_user,
    data: CorrectionCreate,
):
    employee = await get_user_employee(db, current_user)

    # Allow only one pending request per date.
    if await attendance_repository.get_pending_correction_for_day(
        db, employee.id, data.work_date
    ):
        raise ValueError(
            "A correction request for this date is already pending."
        )

    record = await attendance_repository.get_record_for_day(
        db, employee.id, data.work_date
    )

    correction = await attendance_repository.create_correction(
        db,
        {
            "employee_id": employee.id,
            # Link to the existing record, if there is one.
            "attendance_id": record.id if record else None,
            "work_date": data.work_date,
            "requested_check_in_at": data.requested_check_in_at,
            "requested_check_out_at": data.requested_check_out_at,
            "reason": data.reason,
            "status": "pending",
        },
    )

    await invalidate_attendance_cache()
    return correction


# --------------------------------------------------
# EMPLOYEE ATTENDANCE READ OPERATIONS
# --------------------------------------------------

# Returns the logged-in employee's records (up to 100), cached for 2 minutes.
async def get_my_records(
    db,
    current_user,
    from_date=None,
    to_date=None,
):
    cache_key = attendance_cache_key(
        "my_records",
        current_user,
        from_date=from_date,
        to_date=to_date,
    )

    cached = await get_cache(cache_key)

    if cached is not None:
        return cached

    employee = await get_user_employee(db, current_user)

    records = await attendance_repository.list_records(
        db,
        employee.company_id,
        employee_id=employee.id,
        from_date=from_date,
        to_date=to_date,
        limit=100,
    )

    await set_cache(cache_key, records, ttl=120)
    return records


# Returns the logged-in employee's monthly totals.
async def get_my_summary(
    db,
    current_user,
    month: int,
    year: int,
):
    cache_key = attendance_cache_key(
        "my_summary",
        current_user,
        month=month,
        year=year,
    )

    cached = await get_cache(cache_key)

    if cached is not None:
        return cached

    employee = await get_user_employee(db, current_user)

    start, end = month_range(year, month)

    rows = await attendance_repository.monthly_summary(
        db, employee.id, start, end
    )

    # Each row holds: status, days, total minutes, overtime minutes.
    by_status = {
        status: days
        for status, days, _, _ in rows
    }

    recorded_days = sum(
        days for _, days, _, _ in rows
    )

    # Late days still count as present.
    present_days = (
        by_status.get("present", 0)
        + by_status.get("late", 0)
    )

    result = {
        "present_days": present_days,
        "late_days": by_status.get("late", 0),
        "absent_days": by_status.get("absent", 0),
        "on_leave_days": by_status.get("on_leave", 0),
        "total_minutes": sum(
            minutes for _, _, minutes, _ in rows
        ),
        "overtime_minutes": sum(
            overtime for _, _, _, overtime in rows
        ),
        # max(..., 1) avoids division by zero.
        "attendance_percent": round(
            present_days / max(recorded_days, 1) * 100,
            1,
        ),
    }

    await set_cache(cache_key, result, ttl=120)
    return result


# --------------------------------------------------
# ATTENDANCE RECORD LIST
# --------------------------------------------------

# Returns a filtered, paginated list of attendance records.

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
    # Non-admin users can only access their own company.
    if current_user.role != Role.ADMIN.value:
        own_company = await get_user_company_id(
            db, current_user
        )

        if company_id is not None and company_id != own_company:
            raise PermissionError(
                "You cannot access attendance from another company."
            )

        company_id = own_company

    # Include every filter in the cache key.
    cache_key = attendance_cache_key(
        "records",
        current_user,
        company_id=company_id,
        employee_id=employee_id,
        from_date=from_date,
        to_date=to_date,
        status=status,
        work_mode=work_mode,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=offset,
        limit=limit,
    )

    cached = await get_cache(cache_key)

    if cached is not None:
        return cached

    # Use keyword arguments to prevent positional argument errors.
    items = await attendance_repository.list_records(
        db=db,
        company_id=company_id,
        employee_id=employee_id,
        from_date=from_date,
        to_date=to_date,
        status=status,
        work_mode=work_mode,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=offset,
        limit=limit,
    )

    total = await attendance_repository.count_records(
        db=db,
        company_id=company_id,
        employee_id=employee_id,
        from_date=from_date,
        to_date=to_date,
        status=status,
        work_mode=work_mode,
        search=search,
    )

    result = {
        "items": items,
        "total": total,
        "offset": offset,
        "limit": limit,
        "pages": (total + limit - 1) // limit if limit else 0,
    }

    await set_cache(cache_key, result, ttl=120)

    return result



# Returns one record after checking access.
async def get_record(
    db,
    current_user,
    record_id: int,
):
    # Individual record lookup is intentionally not cached.
    record = await attendance_repository.get_record_by_id(
        db, record_id
    )

    if record is None:
        raise AttendanceNotFoundError(
            "Attendance record not found."
        )

    await check_employee_access(
        db, current_user, record.employee_id
    )

    return record


# --------------------------------------------------
# ATTENDANCE DASHBOARD
# --------------------------------------------------

# Returns attendance counts for one day, cached for 1 minute.

async def get_dashboard(
    db,
    current_user,
    day: date | None = None,
):
    day = day or today_ist()

    # Get the company linked to the logged-in user.
    # This works for Admin and HR because both have employee records.
    employee = await get_user_employee(db, current_user)
    company_id = employee.company_id

    cache_key = attendance_cache_key(
        "dashboard",
        current_user,
        company_id=company_id,
        day=day,
    )

    cached = await get_cache(cache_key)

    if cached is not None:
        return cached

    counts = await attendance_repository.status_counts(
        db, company_id, day
    )

    active = await employee_repository.get_active_employees_by_company(
        db, company_id
    )

    total_employees = len(active)

    result = {
        "date": day,
        "total_employees": total_employees,
        "present": (
            counts.get("present", 0)
            + counts.get("late", 0)
        ),
        "late": counts.get("late", 0),
        "absent": counts.get("absent", 0),
        "on_leave": counts.get("on_leave", 0),
        "not_checked_in": max(
            total_employees - sum(counts.values()),
            0,
        ),
        "average_minutes": (
            await attendance_repository.average_minutes(
                db, company_id, day
            )
        ),
    }

    await set_cache(cache_key, result, ttl=60)

    return result



# --------------------------------------------------
# CORRECTION READ OPERATIONS
# --------------------------------------------------

# Returns the logged-in employee's correction requests.
async def get_my_corrections(db, current_user):
    cache_key = attendance_cache_key(
        "my_corrections",
        current_user,
    )

    cached = await get_cache(cache_key)

    if cached is not None:
        return cached

    employee = await get_user_employee(db, current_user)

    records = await attendance_repository.list_corrections(
        db,
        employee_id=employee.id,
    )

    await set_cache(cache_key, records, ttl=120)
    return records


# Returns correction requests; admins see all companies.
async def list_corrections(
    db,
    current_user,
    status=None,
    offset=0,
    limit=50,
):
    company_id = (
        None
        if current_user.role == Role.ADMIN.value
        else await get_user_company_id(db, current_user)
    )

    cache_key = attendance_cache_key(
        "corrections",
        current_user,
        company_id=company_id,
        status=status,
        offset=offset,
        limit=limit,
    )

    cached = await get_cache(cache_key)

    if cached is not None:
        return cached

    records = await attendance_repository.list_corrections(
        db,
        company_id,
        status,
        None,
        offset,
        limit,
    )

    await set_cache(cache_key, records, ttl=120)
    return records