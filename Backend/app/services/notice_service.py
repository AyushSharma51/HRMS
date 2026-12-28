# Notice service: permissions, caching and business rules for notices.

# hashlib and json build cache keys.
import hashlib
import json
from datetime import datetime

# HTTP errors, JSON conversion and the async database session.
from fastapi import HTTPException, status
from fastapi.encoders import jsonable_encoder
from sqlalchemy.ext.asyncio import AsyncSession

# Roles, access control, cache helpers, User model, repositories and schemas.
from app.core.permissions import Role
from app.core.access_control import (
    check_company_access,
    check_notice_access,
    get_user_company_id,
)
from app.core.cache import (
    get_cache,
    set_cache,
    delete_cache_pattern,
)
from app.models.user import User
from app.repositories import (
    company_repository,
    employee_repository,
    notice_repository,
)
from app.schemas.notice import NoticeCreate, NoticeUpdate


# How long a notice list stays cached, in seconds.
NOTICE_CACHE_TTL = 120


# Error type for a missing notice.
class NoticeNotFoundError(ValueError):
    pass


def notice_cache_key(
    current_user: User,
    **filters,
) -> str:
    """Generate a unique cache key for each user and filter combination."""

    payload = {
        "user_id": current_user.id,
        "role": current_user.role,
        "filters": filters,
    }

    serialized = json.dumps(
        payload,
        sort_keys=True,
        default=str,
    )

    key_hash = hashlib.sha256(
        serialized.encode()
    ).hexdigest()

    return f"notice:list:{key_hash}"


async def invalidate_notice_cache() -> None:
    """Invalidate all cached notice listings."""

    await delete_cache_pattern("notice:*")


# The recipient must be a non-deleted employee of the notice's company.
async def validate_recipient(
    db: AsyncSession,
    employee_id: int,
    company_id: int,
) -> None:
    employee = await employee_repository.get_employee_by_id(
        db, employee_id
    )

    if employee is None or employee.is_deleted:
        raise ValueError("Employee not found.")

    if employee.company_id != company_id:
        raise ValueError(
            "Employee must belong to the same company."
        )


# Creates a notice (Admin and HR only).
async def create_notice(
    db: AsyncSession,
    notice_data: NoticeCreate,
    current_user: User,
):
    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot create notices.",
        )

    await check_company_access(
        db, current_user, notice_data.company_id
    )

    company = await company_repository.get_company_by_id(
        db, notice_data.company_id
    )

    if company is None:
        raise ValueError("Company not found.")

    if notice_data.employee_id is not None:
        await validate_recipient(
            db,
            notice_data.employee_id,
            company.id,
        )

    data = notice_data.model_dump()

    # Record the author when the user is linked to an employee.
    data["created_by"] = current_user.employee_id

    notice = await notice_repository.create_notice(
        db,
        data,
    )

    # Cached lists are now out of date.
    await invalidate_notice_cache()

    return notice


# Returns one notice after an access check.
async def get_notice(
    db: AsyncSession,
    notice_id: int,
    current_user: User,
):
    # Keep the access check in place for individual notice retrieval.
    return await check_notice_access(
        db, current_user, notice_id
    )


# Returns a paginated list of notices the user is allowed to see.
async def get_notices(
    db: AsyncSession,
    current_user: User,
    *,
    company_id: int | None = None,
    employee_id: int | None = None,
    include_scheduled: bool = False,
    search: str | None = None,
    category: str | None = None,
    audience_type: str | None = None,
    is_important: bool | None = None,
    is_pinned: bool | None = None,
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
    page: int = 1,
    page_size: int = 10,
):
    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
        Role.EMPLOYEE.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not authorized to access notices.",
        )

    # Non-admins: no scheduled notices, and only their own company.
    if current_user.role != Role.ADMIN.value:
        include_scheduled = False

        own_company_id = await get_user_company_id(
            db, current_user
        )

        if own_company_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not associated with a company.",
            )

        if (
            company_id is not None
            and company_id != own_company_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot access notices from another company.",
            )

        company_id = own_company_id

    # Employees can only ask for their own notices.
    if current_user.role == Role.EMPLOYEE.value:
        if (
            employee_id is not None
            and employee_id != current_user.employee_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only access notices intended for you.",
            )

        employee_id = current_user.employee_id

        # Employees cannot use filters to expose other audiences.
        if audience_type == "individual":
            pass
        elif audience_type not in (None, "all"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid audience filter.",
            )

    elif current_user.role == Role.HR.value:
        # HR can view all notices in their own company.
        employee_id = None

    # Reject a reversed date range.
    if created_from and created_to and created_from > created_to:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="created_from cannot be later than created_to.",
        )

    # Build the cache key only after resolving access restrictions.
    cache_key = notice_cache_key(
        current_user,
        company_id=company_id,
        employee_id=employee_id,
        include_scheduled=include_scheduled,
        search=search,
        category=category,
        audience_type=audience_type,
        is_important=is_important,
        is_pinned=is_pinned,
        created_from=created_from.isoformat() if created_from else None,
        created_to=created_to.isoformat() if created_to else None,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )

    # Return cached results when available.
    cached_result = await get_cache(cache_key)

    if cached_result is not None:
        return cached_result

    # Not cached: load from the database.
    notices, total = await notice_repository.get_notices(
        db,
        company_id=company_id,
        employee_id=employee_id,
        include_scheduled=include_scheduled,
        search=search,
        category=category,
        audience_type=audience_type,
        is_important=is_important,
        is_pinned=is_pinned,
        created_from=created_from,
        created_to=created_to,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )

    # Convert to JSON-safe data so it can be cached.
    result = {
        "items": jsonable_encoder(notices),
        "total": total,
        "page": page,
        "page_size": page_size,
        # Round up so a partly filled last page is counted.
        "total_pages": (total + page_size - 1) // page_size,
        "has_next": page * page_size < total,
        "has_previous": page > 1,
    }

    await set_cache(
        cache_key,
        result,
        ttl=NOTICE_CACHE_TTL,
    )

    return result


# Updates a notice while keeping audience and recipient consistent.
async def update_notice(
    db: AsyncSession,
    notice_id: int,
    notice_data: NoticeUpdate,
    current_user: User,
):
    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot update notices.",
        )

    notice = await check_notice_access(
        db, current_user, notice_id
    )

    update_data = notice_data.model_dump(
        exclude_unset=True
    )

    # Company the notice will belong to after the update.
    new_company_id = update_data.get(
        "company_id",
        notice.company_id,
    )

    await check_company_access(
        db, current_user, new_company_id
    )

    # Audience the notice will have after the update.
    audience = update_data.get(
        "audience_type",
        notice.audience_type,
    )

    # A company-wide notice has no single recipient.
    if audience == "all":
        if update_data.get("employee_id") is not None:
            raise ValueError(
                "employee_id must be empty when audience_type is 'all'."
            )

        update_data["employee_id"] = None

    else:
        # An individual notice needs a valid recipient.
        recipient_id = update_data.get(
            "employee_id",
            notice.employee_id,
        )

        if recipient_id is None:
            raise ValueError(
                "employee_id is required for an individual notice."
            )

        await validate_recipient(
            db,
            recipient_id,
            new_company_id,
        )

    updated_notice = await notice_repository.update_notice(
        db,
        notice,
        update_data,
    )

    await invalidate_notice_cache()

    return updated_notice


# Deletes a notice (Admin and HR only) and clears the cache.
async def delete_notice(
    db: AsyncSession,
    notice_id: int,
    current_user: User,
) -> None:
    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot delete notices.",
        )

    notice = await check_notice_access(
        db, current_user, notice_id
    )

    await notice_repository.delete_notice(
        db, notice
    )

    await invalidate_notice_cache()