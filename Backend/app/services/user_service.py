# User service: permissions and business rules for user accounts.

# hashlib and json build cache keys.
import hashlib
import json

# Database query tools.
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# Cache, roles, access control, password hashing, models, repositories and schemas.
from app.core.cache import delete_cache_pattern, get_cache, set_cache
from app.core.permissions import Role
from app.core.access_control import get_user_company_id
from app.core.security import hash_password
from app.models.employee import Employee
from app.models.user import User
from app.repositories import (
    employee_repository,
    user_repository,
)
from app.schemas.user import UserCreate, UserResponse, UserUpdate

# Builds a unique cache key from the user and the filters.
def user_cache_key(
    operation: str,
    current_user: User,
    **filters,
) -> str:
    payload = {
        "user_id": current_user.id,
        "role": current_user.role,
        **filters,
    }
    serialized = json.dumps(payload, sort_keys=True, default=str)
    digest = hashlib.sha256(serialized.encode("utf-8")).hexdigest()
    return f"user:{operation}:{digest}"

# Admins may manage anyone; HR only employee accounts in their own company.
async def verify_user_access(
    db: AsyncSession,
    target_user: User,
    current_user: User,
) -> None:
    if current_user.role == Role.ADMIN.value:
        return

    if current_user.role != Role.HR.value:
        raise PermissionError(
            "You are not allowed to manage user accounts."
        )

    if target_user.role != Role.EMPLOYEE.value:
        raise PermissionError(
            "HR cannot manage privileged user accounts."
        )

    # Find the company of the target account's employee record.
    result = await db.execute(
        select(Employee.company_id).where(
            Employee.id == target_user.employee_id,
            Employee.is_deleted.is_(False),
        )
    )

    target_company_id = result.scalar_one_or_none()

    if target_company_id is None:
        raise ValueError("Employee record not found.")

    current_company_id = await get_user_company_id(
        db, current_user
    )

    if target_company_id != current_company_id:
        raise PermissionError(
            "You cannot manage users from another company."
        )


# Creates a login account for an existing, active employee.
async def create_user(
    db: AsyncSession,
    user_data: UserCreate,
    current_user: User,
) -> User:
    employee = await employee_repository.get_employee_by_code(
        db, user_data.employee_code.strip()
    )

    if employee is None or employee.is_deleted:
        raise ValueError("Employee not found or inactive.")

    if employee.employment_status != "Active":
        raise ValueError("Employee is not currently active.")

    if not employee.email:
        raise ValueError("Employee does not have an email address.")

    # HR limits: own company and the Employee role only.
    if current_user.role == Role.HR.value:
        current_company_id = await get_user_company_id(
            db, current_user
        )

        if employee.company_id != current_company_id:
            raise PermissionError(
                "You cannot create accounts for another company."
            )

        if user_data.role != Role.EMPLOYEE:
            raise PermissionError(
                "HR can only create employee accounts."
            )

    elif current_user.role != Role.ADMIN.value:
        raise PermissionError(
            "You are not allowed to create user accounts."
        )

    # One account per employee.
    existing_user = await user_repository.get_user_by_employee_id(
        db, employee.id
    )

    if existing_user:
        raise ValueError(
            "This employee already has a user account."
        )

    # The login email comes from the employee record, stored in lowercase.
    email = employee.email.strip().lower()

    existing_email = await user_repository.get_user_by_email(
        db, email
    )

    if existing_email:
        raise ValueError(
            "An account with this email already exists."
        )

    user = await user_repository.create_user(
        db,
        {
            "employee_id": employee.id,
            "email": email,
            # Only the password hash is stored.
            "hashed_password": hash_password(user_data.password),
            "role": user_data.role.value,
            "is_active": True,
        },
    )
    # Cached user lists are now out of date.
    await delete_cache_pattern("user:*")
    return user


# Returns a paginated list of accounts (Admin and HR only).
async def get_users(
    db: AsyncSession,
    current_user: User,
    *,
    page: int = 1,
    page_size: int = 10,
    search: str | None = None,
    role: str | None = None,
    is_active: bool | None = None,
    sort_by: str = "id",
    sort_order: str = "asc",
) -> dict:
    if current_user.role == Role.ADMIN.value:
        company_id = None
    elif current_user.role == Role.HR.value:
        company_id = await get_user_company_id(db, current_user)
    else:
        raise PermissionError(
            "You are not allowed to view user accounts."
        )

    # HR accounts may only see employee accounts in their own company.
    if current_user.role == Role.HR.value:
        role = Role.EMPLOYEE.value

    cache_key = user_cache_key(
        "list",
        current_user,
        page=page,
        page_size=page_size,
        search=search,
        role=role,
        is_active=is_active,
        sort_by=sort_by,
        sort_order=sort_order,
        company_id=company_id,
    )

    cached = await get_cache(cache_key)
    if cached is not None:
        return cached

    # Not cached: load from the database.
    users, total = await user_repository.get_users(
        db,
        role=role,
        is_active=is_active,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
        company_id=company_id,
    )

    # Convert to plain data so it can be cached.
    result = {
        "items": [
            UserResponse.model_validate(user).model_dump(mode="json")
            for user in users
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "has_next": page * page_size < total,
        "has_previous": page > 1,
    }

    await set_cache(cache_key, result, ttl=120)
    return result


# Returns one account after an access check.
async def get_user(
    db: AsyncSession,
    user_id: int,
    current_user: User,
) -> User:
    user = await user_repository.get_user_by_id(
        db, user_id
    )

    if user is None:
        raise ValueError("User account not found.")

    await verify_user_access(
        db, user, current_user
    )

    return user


# Updates only the fields sent in the request.
async def update_user(
    db: AsyncSession,
    user_id: int,
    user_data: UserUpdate,
    current_user: User,
) -> User:
    # Also checks that the current user may manage this account.
    user = await get_user(
        db, user_id, current_user
    )

    update_data = user_data.model_dump(
        exclude_unset=True
    )

    if not update_data:
        raise ValueError("No update fields provided.")

    if "role" in update_data:
        new_role = update_data["role"]

        if new_role is None:
            raise ValueError("Role cannot be empty.")

        if (
            current_user.role == Role.HR.value
            and new_role != Role.EMPLOYEE
        ):
            raise PermissionError(
                "HR cannot assign privileged roles."
            )

        update_data["role"] = new_role.value

    # Do not permit password changes through this endpoint
    # unless the schema explicitly supports a secure password workflow.
    if "hashed_password" in update_data:
        raise ValueError(
            "Password cannot be changed through this endpoint."
        )

    user = await user_repository.update_user(
        db, user, update_data
    )
    await delete_cache_pattern("user:*")
    return user


# Deactivates an account; users cannot deactivate their own.
async def deactivate_user(
    db: AsyncSession,
    user_id: int,
    current_user: User,
) -> User:
    user = await get_user(
        db, user_id, current_user
    )

    if user.id == current_user.id:
        raise ValueError(
            "You cannot deactivate your own account."
        )

    user = await user_repository.deactivate_user(
        db, user
    )
    await delete_cache_pattern("user:*")
    return user