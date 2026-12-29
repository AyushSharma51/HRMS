# Leave service: balance, applying, listing and reviewing leave.

# hashlib and json build cache keys.
import hashlib
import json
from datetime import date, datetime, timezone

# Async database session type.
from sqlalchemy.ext.asyncio import AsyncSession

# Access control, cache, leave policy, models, repository and schemas.
from app.core.access_control import (
    check_employee_access,
    get_user_company_id,
    get_user_employee,
)
from app.core.cache import delete_cache_pattern, get_cache, set_cache
from app.core.leave_policy import (
    LEAVE_ALLOWANCE,
    MAX_DAYS_PER_REQUEST,
    LeaveType,
    leave_year,
)
from app.core.permissions import Role
from app.models.leave import LeaveRequest
from app.models.user import User
from app.repositories import leave_repository
from app.schemas.leave import LeaveCreate, LeaveResponse, LeaveReview


# Raised when a leave request cannot be found.
class LeaveNotFoundError(ValueError):
    pass


def leave_cache_key(
    operation: str,
    current_user: User,
    **filters,
) -> str:
    """Same key scheme as payroll_service.payroll_cache_key."""
    payload = {
        "user_id": current_user.id,
        "role": current_user.role,
        **filters,
    }
    # sort_keys gives the same text for the same data.
    serialized = json.dumps(payload, sort_keys=True, default=str)
    digest = hashlib.sha256(serialized.encode("utf-8")).hexdigest()
    return f"leave:{operation}:{digest}"



# Number of days, counting both the start and end date.
def days_between(from_date: date, to_date: date) -> int:
    return (to_date - from_date).days + 1


# Returns the user's allowance, used and remaining days for each leave type.
async def get_balance(
    db: AsyncSession,
    current_user: User,
    year: int | None = None,
) -> list[dict]:
    # Authorization/employee resolution runs BEFORE the cache read,
    # so a deleted employee can never be served cached data.
    employee = await get_user_employee(db, current_user)
    # Default to the current leave year (April-based).
    effective_year = year or leave_year(date.today())

    cache_key = leave_cache_key(
        "balance",
        current_user,
        employee_id=employee.id,
        year=effective_year,
    )
    cached_balance = await get_cache(cache_key)
    if cached_balance is not None:
        return cached_balance

    balance = []

    # Only approved leave counts as used here.
    for leave_type in LeaveType:
        used = await leave_repository.sum_leave_days(
            db,
            employee.id,
            leave_type.value,
            effective_year,
            ("approved",),
        )
        allowance = LEAVE_ALLOWANCE[leave_type]

        balance.append(
            {
                "leave_type": leave_type.value,
                "allowance": allowance,
                "used": used,
                # Never show a negative remaining balance.
                "remaining": max(allowance - used, 0),
            }
        )

    # Cache the result for 2 minutes.
    await set_cache(cache_key, balance, ttl=120)
    return balance


# Creates a pending leave request after validating dates and allowance.
async def apply_leave(
    db: AsyncSession,
    current_user: User,
    data: LeaveCreate,
) -> LeaveRequest:
    employee = await get_user_employee(db, current_user)

    total_days = days_between(data.from_date, data.to_date)

    if leave_year(data.from_date) != leave_year(data.to_date):
        raise ValueError(
            "A leave application cannot span two leave years."
        )

    if total_days > MAX_DAYS_PER_REQUEST:
        raise ValueError(
            f"A leave application can cover at most {MAX_DAYS_PER_REQUEST} days."
        )

    # Reject dates that clash with another request.
    overlapping = await leave_repository.get_overlapping_leave(
        db,
        employee.id,
        data.from_date,
        data.to_date,
    )

    if overlapping is not None:
        raise ValueError(
            "You already have a pending or approved leave overlapping these dates."
        )

    # Pending requests reserve days too, so two applications together
    # can never exceed the yearly allowance.
    leave_yr = leave_year(data.from_date)

    reserved = await leave_repository.sum_leave_days(
        db,
        employee.id,
        data.leave_type.value,
        leave_yr,
        ("pending", "approved"),
    )
    allowance = LEAVE_ALLOWANCE[data.leave_type]

    if reserved + total_days > allowance:
        raise ValueError(
            f"Not enough {data.leave_type.value} leave left for "
            f"leave year {leave_yr}: {allowance - reserved} day(s) remaining."
        )

    created_leave = await leave_repository.create_leave_request(
        db,
        {
            "employee_id": employee.id,
            "leave_type": data.leave_type.value,
            "from_date": data.from_date,
            "to_date": data.to_date,
            "total_days": total_days,
            "reason": data.reason.strip(),
            "status": "pending",
        },
    )

    # Clear cached leave data so it is not out of date.
    await delete_cache_pattern("leave:*")
    return created_leave


# Returns the user's own leaves with filters, sorting and pagination.
async def get_my_leaves(
    db: AsyncSession,
    current_user: User,
    year: int | None = None,
    status_filter: str | None = None,
    leave_type: str | None = None,
    sort_by: str = "from_date",
    sort_order: str = "desc",
    page: int = 1,
    page_size: int = 10,
) -> list[dict]:
    employee = await get_user_employee(db, current_user)

    cache_key = leave_cache_key(
        "my_leaves",
        current_user,
        employee_id=employee.id,
        year=year,
        status=status_filter,
        leave_type=leave_type,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    cached_result = await get_cache(cache_key)
    if cached_result is not None:
        return cached_result

    records = await leave_repository.list_my_leaves(
        db,
        employee.id,
        year=year,
        status=status_filter,
        leave_type=leave_type,
        sort_by=sort_by,
        sort_order=sort_order,
        # Skip the records on earlier pages.
        offset=(page - 1) * page_size,
        limit=page_size,
    )

    # Convert to plain dictionaries so the result can be cached.
    result = [
        LeaveResponse.model_validate(record).model_dump(mode="json")
        for record in records
    ]

    await set_cache(cache_key, result, ttl=120)
    return result


# Returns one leave request after checking access to the employee.
async def get_leave(
    db: AsyncSession,
    current_user: User,
    leave_id: int,
) -> LeaveRequest:
    leave = await leave_repository.get_leave_by_id(db, leave_id)

    if leave is None:
        raise LeaveNotFoundError("Leave request not found.")

    await check_employee_access(db, current_user, leave.employee_id)

    return leave


# Returns a paginated list of leaves within the user's company scope.
async def list_leaves(
    db: AsyncSession,
    current_user: User,
    company_id: int | None = None,
    employee_id: int | None = None,
    leave_type: str | None = None,
    status_filter: str | None = None,
    year: int | None = None,
    page: int = 1,
    page_size: int = 10,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> dict:
    # Admins may choose any company; others are limited to their own.
    if current_user.role == Role.ADMIN.value:
        company_scope = company_id
    else:
        own_company_id = await get_user_company_id(db, current_user)

        if company_id is not None and company_id != own_company_id:
            raise PermissionError(
                "You cannot access leaves from another company."
            )

        company_scope = own_company_id

    # Key uses the RESOLVED scope, so HR can never collide with
    # another tenant's cached page.
    cache_key = leave_cache_key(
        "list",
        current_user,
        company_id=company_scope,
        employee_id=employee_id,
        leave_type=leave_type,
        status=status_filter,
        year=year,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    cached_result = await get_cache(cache_key)
    if cached_result is not None:
        return cached_result

    offset = (page - 1) * page_size

    items, total = await leave_repository.list_leaves(
        db,
        company_scope,
        employee_id,
        leave_type,
        status_filter,
        year,
        offset,
        page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )

    result = {
        "items": [
            LeaveResponse.model_validate(item).model_dump(mode="json")
            for item in items
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        # Round up so a partly filled last page is counted.
        "total_pages": (total + page_size - 1) // page_size,
    }

    await set_cache(cache_key, result, ttl=120)
    return result


# Approves or rejects a pending leave request.
async def review_leave(
    db: AsyncSession,
    current_user: User,
    leave_id: int,
    decision: LeaveReview,
) -> LeaveRequest:
    leave = await leave_repository.get_leave_by_id(db, leave_id)

    if leave is None:
        raise LeaveNotFoundError("Leave request not found.")

    await check_employee_access(db, current_user, leave.employee_id)

    # Nobody may review their own request.
    if leave.employee_id == current_user.employee_id:
        raise ValueError("You cannot review your own leave application.")

    if leave.status != "pending":
        raise ValueError("This leave application was already reviewed.")

    # Check the allowance again at approval time.
    if decision.status == "approved":
        used = await leave_repository.sum_leave_days(
            db,
            leave.employee_id,
            leave.leave_type,
            leave_year(leave.from_date),
            ("approved",),
        )
        allowance = LEAVE_ALLOWANCE[LeaveType(leave.leave_type)]

        if used + leave.total_days > allowance:
            raise ValueError(
                "Approving this leave would exceed the yearly allowance."
            )

    reviewed_leave = await leave_repository.update_leave(
        db,
        leave,
        {
            "status": decision.status,
            "reviewed_by_id": current_user.id,
            "reviewed_at": datetime.now(timezone.utc),
            "review_note": decision.review_note,
        },
    )

    await delete_cache_pattern("leave:*")
    return reviewed_leave